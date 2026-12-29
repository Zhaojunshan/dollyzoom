//+------------------------------------------------------------------+
//|                                     DollyzoomSignalListener.mq5  |
//|        Read-only MT5 signal listener for dollyzoom.top Worker    |
//|                                                                  |
//| Strictly READ-ONLY: never places, modifies, or closes orders.    |
//| Setup in MetaTrader 5:                                           |
//|   1. Tools -> Options -> Expert Advisors                         |
//|      Enable "Allow WebRequest for listed URL" and add:           |
//|      https://api.dollyzoom.top                                   |
//|   2. Copy this file into MQL5/Experts/ and compile in MetaEditor |
//|   3. Attach to any chart and fill InpIngestSecret locally        |
//|      (never hardcode secrets in source code).                    |
//+------------------------------------------------------------------+
#property copyright "Trade Journal (dollyzoom.top)"
#property version   "1.01"
#property strict

input string InpEndpointUrl      = "https://api.dollyzoom.top/api/ingest/event"; // Worker event ingest URL
input string InpIngestSecret     = "";                                           // Bearer secret (enter locally in MT5)
input string InpAccountLabel     = "Demo 60171469";                              // Public display label
input int    InpHeartbeatSeconds = 300;                                          // Equity heartbeat interval (seconds)
input bool   InpSendSlTpUpdates  = true;                                         // Push SL/TP edits in real time
input int    InpHttpTimeoutMs    = 3000;                                         // WebRequest timeout (ms)

//+------------------------------------------------------------------+
//| Helpers                                                          |
//+------------------------------------------------------------------+
string GetAccountClass()
{
   long mode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
   if(mode == ACCOUNT_TRADE_MODE_DEMO)    return "demo";
   if(mode == ACCOUNT_TRADE_MODE_CONTEST) return "contest";
   if(mode == ACCOUNT_TRADE_MODE_REAL)    return "live";
   return "unknown";
}

string JsonEscape(const string raw)
{
   string out = raw;
   StringReplace(out, "\\", "\\\\");
   StringReplace(out, "\"", "\\\"");
   StringReplace(out, "\r", "");
   StringReplace(out, "\n", " ");
   return out;
}

string FormatUtcIso(const datetime serverTime)
{
   int offset = (int)(TimeGMT() - TimeCurrent());
   datetime utc = (serverTime > 0) ? (datetime)(serverTime + offset) : TimeGMT();
   MqlDateTime dt;
   TimeToStruct(utc, dt);
   return StringFormat("%04d-%02d-%02dT%02d:%02d:%02dZ",
                       dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);
}

string OpaqueSignalId(const long positionId)
{
   string inputStr = InpAccountLabel + ":" + IntegerToString(positionId);
   uchar src[];
   uchar key[];
   uchar hash[];
   StringToCharArray(inputStr, src, 0, StringLen(inputStr), CP_UTF8);
   if(CryptEncode(CRYPT_HASH_SHA256, src, key, hash) > 0)
   {
      string hex = "";
      int limit = MathMin(ArraySize(hash), 8); // 16 hex chars
      for(int i = 0; i < limit; i++)
         hex += StringFormat("%02x", hash[i]);
      return "sig-" + hex;
   }
   return "sig-fallback-" + IntegerToString((int)(positionId % 999999));
}

string OptionalNumberJson(const double value, const int digits)
{
   if(value <= 0.0 || !MathIsValidNumber(value))
      return "null";
   return DoubleToString(value, digits);
}

bool PostJsonEvent(const string jsonBody)
{
   if(StringLen(InpEndpointUrl) == 0 || StringLen(InpIngestSecret) == 0)
   {
      Print("[DollyzoomSignalListener] Missing InpEndpointUrl or InpIngestSecret. Skipping push.");
      return false;
   }

   uchar postData[];
   int bodyLen = StringToCharArray(jsonBody, postData, 0, WHOLE_ARRAY, CP_UTF8);
   if(bodyLen > 0)
      ArrayResize(postData, bodyLen - 1); // Strip trailing null byte

   uchar result[];
   string resultHeaders = "";
   string headers = "Content-Type: application/json; charset=utf-8\r\n"
                  + "Authorization: Bearer " + InpIngestSecret + "\r\n"
                  + "User-Agent: DollyzoomMT5/1.01\r\n";

   ResetLastError();
   int status = WebRequest("POST", InpEndpointUrl, headers, InpHttpTimeoutMs, postData, result, resultHeaders);
   if(status == -1)
   {
      int err = GetLastError();
      PrintFormat("[DollyzoomSignalListener] WebRequest failed (err=%d). Ensure %s is added under Tools -> Options -> Expert Advisors -> Allow WebRequest.",
                  err, InpEndpointUrl);
      return false;
   }

   if(status < 200 || status >= 300)
   {
      string respText = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
      PrintFormat("[DollyzoomSignalListener] HTTP %d: %s", status, respText);
      return false;
   }
   return true;
}

void SendEquityHeartbeat()
{
   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   double balance  = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity   = AccountInfoDouble(ACCOUNT_EQUITY);
   string nowIso   = FormatUtcIso(TimeCurrent());

   string body = StringFormat(
      "{\"eventType\":\"equity_heartbeat\",\"accountLabel\":\"%s\",\"accountClass\":\"%s\",\"currency\":\"%s\",\"time\":\"%s\",\"balance\":%.2f,\"equity\":%.2f}",
      JsonEscape(InpAccountLabel),
      GetAccountClass(),
      JsonEscape(currency),
      nowIso,
      balance,
      equity
   );
   PostJsonEvent(body);
}

void HandleDealAdded(const ulong dealTicket)
{
   if(!HistoryDealSelect(dealTicket))
      return;

   long dealType  = HistoryDealGetInteger(dealTicket, DEAL_TYPE);
   long dealEntry = HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
   if(dealType != DEAL_TYPE_BUY && dealType != DEAL_TYPE_SELL)
      return;

   long   posId    = HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
   string symbol   = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
   int    digits   = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
   if(digits <= 0 || digits > 8) digits = 5;

   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   string sigId    = OpaqueSignalId(posId);

   // 1. New opening execution -> 0-delay signal_open
   if(dealEntry == DEAL_ENTRY_IN)
   {
      string side      = (dealType == DEAL_TYPE_BUY) ? "buy" : "sell";
      double openPrice = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
      datetime openTs  = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);
      double sl        = 0.0;
      double tp        = 0.0;

      if(PositionSelectByTicket((ulong)posId))
      {
         sl = PositionGetDouble(POSITION_SL);
         tp = PositionGetDouble(POSITION_TP);
      }

      string body = StringFormat(
         "{\"eventType\":\"signal_open\",\"accountLabel\":\"%s\",\"accountClass\":\"%s\",\"currency\":\"%s\",\"signalId\":\"%s\",\"symbol\":\"%s\",\"side\":\"%s\",\"openTime\":\"%s\",\"openPrice\":%s,\"sl\":%s,\"tp\":%s}",
         JsonEscape(InpAccountLabel),
         GetAccountClass(),
         JsonEscape(currency),
         sigId,
         JsonEscape(symbol),
         side,
         FormatUtcIso(openTs),
         DoubleToString(openPrice, digits),
         OptionalNumberJson(sl, digits),
         OptionalNumberJson(tp, digits)
      );
      PostJsonEvent(body);
      return;
   }

   // 2. Closing execution -> compute full round-turn summary when flat
   if(dealEntry == DEAL_ENTRY_OUT || dealEntry == DEAL_ENTRY_OUT_BY)
   {
      // Only emit closed round turn once remaining open position volume is zero
      if(PositionSelectByTicket((ulong)posId) && PositionGetDouble(POSITION_VOLUME) > 1e-8)
         return;

      if(!HistorySelectByPosition(posId))
         return;

      int total = HistoryDealsTotal();
      double volIn = 0.0, volOut = 0.0;
      double weightedOpen = 0.0, weightedClose = 0.0;
      double profit = 0.0, commission = 0.0, swap = 0.0;
      datetime openTs = 0, closeTs = 0;
      string openSide = "";

      for(int i = 0; i < total; i++)
      {
         ulong t = HistoryDealGetTicket(i);
         if(t == 0) continue;
         long dt = HistoryDealGetInteger(t, DEAL_TYPE);
         long de = HistoryDealGetInteger(t, DEAL_ENTRY);
         if(dt != DEAL_TYPE_BUY && dt != DEAL_TYPE_SELL) continue;

         double v = HistoryDealGetDouble(t, DEAL_VOLUME);
         double p = HistoryDealGetDouble(t, DEAL_PRICE);
         datetime tm = (datetime)HistoryDealGetInteger(t, DEAL_TIME);

         profit     += HistoryDealGetDouble(t, DEAL_PROFIT);
         commission += HistoryDealGetDouble(t, DEAL_COMMISSION);
         swap       += HistoryDealGetDouble(t, DEAL_SWAP);

         if(de == DEAL_ENTRY_IN)
         {
            volIn += v;
            weightedOpen += p * v;
            if(openTs == 0 || tm < openTs)
            {
               openTs = tm;
               openSide = (dt == DEAL_TYPE_BUY) ? "buy" : "sell";
            }
         }
         else if(de == DEAL_ENTRY_OUT || de == DEAL_ENTRY_OUT_BY)
         {
            volOut += v;
            weightedClose += p * v;
            if(tm > closeTs) closeTs = tm;
         }
      }

      if(volIn <= 0.0 || volOut <= 0.0 || StringLen(openSide) == 0)
         return;

      double avgOpen  = weightedOpen / volIn;
      double avgClose = weightedClose / volOut;

      string body = StringFormat(
         "{\"eventType\":\"signal_close\",\"accountLabel\":\"%s\",\"accountClass\":\"%s\",\"currency\":\"%s\",\"signalId\":\"%s\",\"symbol\":\"%s\",\"side\":\"%s\",\"volume\":%.4f,\"openTime\":\"%s\",\"closeTime\":\"%s\",\"openPrice\":%s,\"closePrice\":%s,\"profit\":%.2f,\"commission\":%.2f,\"swap\":%.2f}",
         JsonEscape(InpAccountLabel),
         GetAccountClass(),
         JsonEscape(currency),
         sigId,
         JsonEscape(symbol),
         openSide,
         volIn,
         FormatUtcIso(openTs),
         FormatUtcIso(closeTs),
         DoubleToString(avgOpen, digits),
         DoubleToString(avgClose, digits),
         profit,
         commission,
         swap
      );
      PostJsonEvent(body);
   }
}

void HandlePositionModified(const ulong posTicket)
{
   if(!InpSendSlTpUpdates || posTicket == 0)
      return;
   if(!PositionSelectByTicket(posTicket))
      return;

   long   posId     = PositionGetInteger(POSITION_IDENTIFIER);
   string symbol    = PositionGetString(POSITION_SYMBOL);
   long   posType   = PositionGetInteger(POSITION_TYPE);
   string side      = (posType == POSITION_TYPE_BUY) ? "buy" : (posType == POSITION_TYPE_SELL) ? "sell" : "";
   if(StringLen(side) == 0) return;

   int digits = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
   if(digits <= 0 || digits > 8) digits = 5;

   double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
   double sl        = PositionGetDouble(POSITION_SL);
   double tp        = PositionGetDouble(POSITION_TP);
   datetime openTs  = (datetime)PositionGetInteger(POSITION_TIME);
   string currency  = AccountInfoString(ACCOUNT_CURRENCY);

   string body = StringFormat(
      "{\"eventType\":\"signal_modify\",\"accountLabel\":\"%s\",\"accountClass\":\"%s\",\"currency\":\"%s\",\"signalId\":\"%s\",\"symbol\":\"%s\",\"side\":\"%s\",\"openTime\":\"%s\",\"time\":\"%s\",\"openPrice\":%s,\"sl\":%s,\"tp\":%s}",
      JsonEscape(InpAccountLabel),
      GetAccountClass(),
      JsonEscape(currency),
      OpaqueSignalId(posId),
      JsonEscape(symbol),
      side,
      FormatUtcIso(openTs),
      FormatUtcIso(TimeCurrent()),
      DoubleToString(openPrice, digits),
      OptionalNumberJson(sl, digits),
      OptionalNumberJson(tp, digits)
   );
   PostJsonEvent(body);
}

//+------------------------------------------------------------------+
//| Lifecycle                                                        |
//+------------------------------------------------------------------+
int OnInit()
{
   if(StringLen(InpIngestSecret) == 0)
      Print("[DollyzoomSignalListener] Warning: InpIngestSecret is empty. Fill it in EA Inputs to enable pushing.");

   int interval = MathMax(30, InpHeartbeatSeconds);
   EventSetTimer(interval);
   PrintFormat("[DollyzoomSignalListener] Read-only listener active for %s (heartbeat=%ds).", InpAccountLabel, interval);
   SendEquityHeartbeat();
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   SendEquityHeartbeat();
}

void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest &request,
                        const MqlTradeResult &result)
{
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD && trans.deal > 0)
   {
      HandleDealAdded(trans.deal);
      return;
   }
   if(trans.type == TRADE_TRANSACTION_POSITION && trans.position > 0)
   {
      HandlePositionModified(trans.position);
      return;
   }
}
//+------------------------------------------------------------------+
