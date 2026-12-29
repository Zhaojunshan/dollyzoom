//+------------------------------------------------------------------+
//|                                     DollyzoomSignalListener.mq5  |
//|        Read-only MT5 signal listener for dollyzoom.top Worker    |
//|                                                                  |
//| Strictly READ-ONLY: never places, modifies, or closes orders.    |
//| v1.02: Adds optional one-shot historical closed-trade & balance  |
//|        curve backfill on startup via /api/ingest/snapshot.       |
//|                                                                  |
//| Setup in MetaTrader 5:                                           |
//|   1. Tools -> Options -> Expert Advisors                         |
//|      Enable "Allow WebRequest for listed URL" and add:           |
//|      https://api.dollyzoom.top                                   |
//|   2. Copy this file into MQL5/Experts/ and compile in MetaEditor |
//|   3. Attach to any chart and fill InpIngestSecret locally        |
//|      (never hardcode secrets in source code).                    |
//+------------------------------------------------------------------+
#property copyright "Trade Journal (dollyzoom.top)"
#property version   "1.02"
#property strict

input string InpEndpointUrl           = "https://api.dollyzoom.top/api/ingest/event"; // Worker event ingest URL
input string InpIngestSecret          = "";                                           // Bearer secret (enter locally in MT5)
input string InpAccountLabel          = "Demo 60174450";                              // Public display label
input bool   InpBackfillHistoryOnInit = true;                                         // Backfill full closed history & curve on start
input double InpStartingBalance       = 0.0;                                          // Starting balance (0 = auto-detect)
input string InpStartingBalanceTime   = "";                                           // Starting UTC ISO time (blank = auto)
input int    InpMaxBackfillTrades     = 2000;                                         // Max historical closed trades to upload
input int    InpHeartbeatSeconds      = 300;                                          // Equity heartbeat interval (seconds)
input bool   InpSendSlTpUpdates       = true;                                         // Push SL/TP edits in real time
input int    InpHttpTimeoutMs         = 10000;                                        // WebRequest timeout (ms)

//+------------------------------------------------------------------+
//| Structs for fast O(N log N) historical round-turn aggregation    |
//+------------------------------------------------------------------+
struct DealRow
{
   long     pos_id;
   ulong    ticket;
   datetime deal_time;
   long     deal_type;
   long     deal_entry;
   double   volume;
   double   price;
   double   profit;
   double   commission;
   double   swap;
   string   symbol;
   int      digits;
};

struct ClosedTradeRow
{
   string   symbol;
   string   side;
   double   volume;
   datetime open_ts;
   datetime close_ts;
   double   open_price;
   double   close_price;
   double   profit;
   double   commission;
   double   swap;
   int      partial_closes;
   int      digits;
};

struct CashflowRow
{
   datetime cf_time;
   string   cf_type;
   double   amount;
};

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

int GetBrokerToUtcOffsetSeconds()
{
   datetime srv = TimeTradeServer();
   if(srv <= 0) srv = TimeCurrent();
   double diff = (double)(TimeGMT() - srv);
   // Snap to nearest 15-minute timezone step to avoid 1-2s jitter
   return (int)(MathRound(diff / 900.0) * 900.0);
}

string FormatUtcTimestamp(const datetime utcTime)
{
   MqlDateTime dt;
   TimeToStruct(utcTime, dt);
   return StringFormat("%04d-%02d-%02dT%02d:%02d:%02dZ",
                       dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);
}

string FormatServerTimeAsUtcIso(const datetime serverTime)
{
   if(serverTime <= 0)
      return FormatUtcTimestamp(TimeGMT());
   int offset = GetBrokerToUtcOffsetSeconds();
   return FormatUtcTimestamp((datetime)(serverTime + offset));
}

string DeriveSnapshotUrl(const string eventUrl)
{
   string url = eventUrl;
   int idx = StringFind(url, "/api/ingest/event");
   if(idx >= 0)
   {
      StringReplace(url, "/api/ingest/event", "/api/ingest/snapshot");
      return url;
   }
   int len = StringLen(url);
   if(len > 0 && StringGetCharacter(url, len - 1) == '/')
      return url + "api/ingest/snapshot";
   return url + "/api/ingest/snapshot";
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

bool PostJsonToUrl(const string targetUrl, const string jsonBody, const string tag)
{
   if(StringLen(targetUrl) == 0 || StringLen(InpIngestSecret) == 0)
   {
      Print("[DollyzoomSignalListener] Missing URL or InpIngestSecret. Skipping push.");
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
                  + "User-Agent: DollyzoomMT5/1.02\r\n";

   ResetLastError();
   int status = WebRequest("POST", targetUrl, headers, InpHttpTimeoutMs, postData, result, resultHeaders);
   if(status == -1)
   {
      int err = GetLastError();
      PrintFormat("[DollyzoomSignalListener] %s WebRequest failed (err=%d). Ensure %s is added under Tools -> Options -> Expert Advisors -> Allow WebRequest.",
                  tag, err, targetUrl);
      return false;
   }

   string respText = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   if(status < 200 || status >= 300)
   {
      PrintFormat("[DollyzoomSignalListener] %s HTTP %d: %s", tag, status, respText);
      return false;
   }
   return true;
}

bool PostJsonEvent(const string jsonBody)
{
   return PostJsonToUrl(InpEndpointUrl, jsonBody, "Event");
}

//+------------------------------------------------------------------+
//| ShellSort helpers (O(N log N), zero recursion overflow risk)     |
//+------------------------------------------------------------------+
bool DealComesBefore(const DealRow &a, const DealRow &b)
{
   if(a.pos_id != b.pos_id)       return (a.pos_id < b.pos_id);
   if(a.deal_time != b.deal_time) return (a.deal_time < b.deal_time);
   return (a.ticket < b.ticket);
}

void SortDealsByPosition(DealRow &arr[])
{
   int n = ArraySize(arr);
   for(int gap = n / 2; gap > 0; gap /= 2)
   {
      for(int i = gap; i < n; i++)
      {
         DealRow tmp = arr[i];
         int j = i;
         while(j >= gap && DealComesBefore(tmp, arr[j - gap]))
         {
            arr[j] = arr[j - gap];
            j -= gap;
         }
         arr[j] = tmp;
      }
   }
}

void SortClosedTradesByCloseTime(ClosedTradeRow &arr[])
{
   int n = ArraySize(arr);
   for(int gap = n / 2; gap > 0; gap /= 2)
   {
      for(int i = gap; i < n; i++)
      {
         ClosedTradeRow tmp = arr[i];
         int j = i;
         while(j >= gap && (tmp.close_ts < arr[j - gap].close_ts ||
               (tmp.close_ts == arr[j - gap].close_ts && tmp.open_ts < arr[j - gap].open_ts)))
         {
            arr[j] = arr[j - gap];
            j -= gap;
         }
         arr[j] = tmp;
      }
   }
}

//+------------------------------------------------------------------+
//| Startup one-shot historical backfill (/api/ingest/snapshot)      |
//+------------------------------------------------------------------+
bool BackfillHistorySnapshot()
{
   if(!HistorySelect(0, TimeCurrent() + 86400))
   {
      PrintFormat("[DollyzoomSignalListener] Backfill skipped: HistorySelect failed (err=%d).", GetLastError());
      return false;
   }

   int totalDeals = HistoryDealsTotal();
   DealRow     tradeDeals[];
   int         tradeDealCount = 0;
   CashflowRow balanceOps[];
   int         balanceOpCount = 0;

   for(int i = 0; i < totalDeals; i++)
   {
      ulong ticket = HistoryDealGetTicket(i);
      if(ticket == 0) continue;

      long dType = HistoryDealGetInteger(ticket, DEAL_TYPE);
      datetime dTime = (datetime)HistoryDealGetInteger(ticket, DEAL_TIME);

      if(dType == DEAL_TYPE_BALANCE)
      {
         double amt = HistoryDealGetDouble(ticket, DEAL_PROFIT);
         if(MathAbs(amt) > 0.0001)
         {
            ArrayResize(balanceOps, balanceOpCount + 1, 32);
            balanceOps[balanceOpCount].cf_time = dTime;
            balanceOps[balanceOpCount].cf_type = (amt > 0.0) ? "deposit" : "withdrawal";
            balanceOps[balanceOpCount].amount  = MathAbs(amt);
            balanceOpCount++;
         }
         continue;
      }

      if(dType != DEAL_TYPE_BUY && dType != DEAL_TYPE_SELL)
         continue;

      long posId = HistoryDealGetInteger(ticket, DEAL_POSITION_ID);
      if(posId <= 0) continue;

      string sym = HistoryDealGetString(ticket, DEAL_SYMBOL);
      int symDigits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      if(symDigits <= 0 || symDigits > 8) symDigits = 5;

      ArrayResize(tradeDeals, tradeDealCount + 1, 256);
      tradeDeals[tradeDealCount].pos_id     = posId;
      tradeDeals[tradeDealCount].ticket     = ticket;
      tradeDeals[tradeDealCount].deal_time  = dTime;
      tradeDeals[tradeDealCount].deal_type  = dType;
      tradeDeals[tradeDealCount].deal_entry = HistoryDealGetInteger(ticket, DEAL_ENTRY);
      tradeDeals[tradeDealCount].volume     = HistoryDealGetDouble(ticket, DEAL_VOLUME);
      tradeDeals[tradeDealCount].price      = HistoryDealGetDouble(ticket, DEAL_PRICE);
      tradeDeals[tradeDealCount].profit     = HistoryDealGetDouble(ticket, DEAL_PROFIT);
      tradeDeals[tradeDealCount].commission = HistoryDealGetDouble(ticket, DEAL_COMMISSION);
      tradeDeals[tradeDealCount].swap       = HistoryDealGetDouble(ticket, DEAL_SWAP);
      tradeDeals[tradeDealCount].symbol     = sym;
      tradeDeals[tradeDealCount].digits     = symDigits;
      tradeDealCount++;
   }

   // Group deals by position_id and aggregate strictly closed round turns
   SortDealsByPosition(tradeDeals);

   ClosedTradeRow closedTrades[];
   int closedCount = 0;
   double totalClosedNetPnl = 0.0;
   datetime earliestTradeTs = 0;

   int idx = 0;
   while(idx < tradeDealCount)
   {
      long curPos = tradeDeals[idx].pos_id;
      int endIdx = idx;
      while(endIdx < tradeDealCount && tradeDeals[endIdx].pos_id == curPos)
         endIdx++;

      // Skip positions that are still open
      bool stillOpen = (PositionSelectByTicket((ulong)curPos) && PositionGetDouble(POSITION_VOLUME) > 1e-8);
      if(!stillOpen)
      {
         bool valid = true;
         double volIn = 0.0, volOut = 0.0;
         double wOpen = 0.0, wClose = 0.0;
         double sumProfit = 0.0, sumComm = 0.0, sumSwap = 0.0;
         datetime openTs = 0, closeTs = 0;
         string sym = "";
         string openSide = "";
         int outDeals = 0;
         int symDigits = 5;

         for(int k = idx; k < endIdx; k++)
         {
            long entry = tradeDeals[k].deal_entry;
            if(entry == DEAL_ENTRY_INOUT)
            {
               valid = false;
               break;
            }
            if(StringLen(sym) == 0)
            {
               sym = tradeDeals[k].symbol;
               symDigits = tradeDeals[k].digits;
            }
            else if(sym != tradeDeals[k].symbol)
            {
               valid = false;
               break;
            }

            sumProfit += tradeDeals[k].profit;
            sumComm   += tradeDeals[k].commission;
            sumSwap   += tradeDeals[k].swap;

            if(entry == DEAL_ENTRY_IN)
            {
               string sideNow = (tradeDeals[k].deal_type == DEAL_TYPE_BUY) ? "buy" : "sell";
               if(StringLen(openSide) == 0)
                  openSide = sideNow;
               else if(openSide != sideNow)
               {
                  valid = false;
                  break;
               }
               volIn += tradeDeals[k].volume;
               wOpen += tradeDeals[k].price * tradeDeals[k].volume;
               if(openTs == 0 || tradeDeals[k].deal_time < openTs)
                  openTs = tradeDeals[k].deal_time;
            }
            else if(entry == DEAL_ENTRY_OUT || entry == DEAL_ENTRY_OUT_BY)
            {
               volOut += tradeDeals[k].volume;
               wClose += tradeDeals[k].price * tradeDeals[k].volume;
               outDeals++;
               if(tradeDeals[k].deal_time > closeTs)
                  closeTs = tradeDeals[k].deal_time;
            }
         }

         if(valid && volIn > 0.0 && volOut > 0.0 && MathAbs(volIn - volOut) <= 1e-4 &&
            StringLen(sym) > 0 && StringLen(openSide) > 0 && openTs > 0 && closeTs > 0)
         {
            if(closeTs < openTs) closeTs = openTs;
            ArrayResize(closedTrades, closedCount + 1, 256);
            closedTrades[closedCount].symbol         = sym;
            closedTrades[closedCount].side           = openSide;
            closedTrades[closedCount].volume         = volIn;
            closedTrades[closedCount].open_ts        = openTs;
            closedTrades[closedCount].close_ts       = closeTs;
            closedTrades[closedCount].open_price     = wOpen / volIn;
            closedTrades[closedCount].close_price    = wClose / volOut;
            closedTrades[closedCount].profit         = sumProfit;
            closedTrades[closedCount].commission     = sumComm;
            closedTrades[closedCount].swap           = sumSwap;
            closedTrades[closedCount].partial_closes = MathMax(1, outDeals);
            closedTrades[closedCount].digits         = symDigits;
            closedCount++;

            totalClosedNetPnl += (sumProfit + sumComm + sumSwap);
            if(earliestTradeTs == 0 || openTs < earliestTradeTs)
               earliestTradeTs = openTs;
         }
      }
      idx = endIdx;
   }

   SortClosedTradesByCloseTime(closedTrades);

   // Determine startingBalance, startingBalanceTime, and subsequent cashflows
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   if(StringLen(currency) != 3) currency = "USD";
   string nowIso = FormatUtcTimestamp(TimeGMT());

   double startBal = InpStartingBalance;
   string startIso = InpStartingBalanceTime;
   int    skipCfIdx = -1;

   if(startBal <= 0.0)
   {
      // Use the first positive balance deposit as startingBalance
      for(int c = 0; c < balanceOpCount; c++)
      {
         if(balanceOps[c].cf_type == "deposit")
         {
            startBal  = balanceOps[c].amount;
            skipCfIdx = c;
            if(StringLen(startIso) == 0)
               startIso = FormatServerTimeAsUtcIso(balanceOps[c].cf_time);
            break;
         }
      }
      // Fallback if broker trimmed the opening deposit record
      if(startBal <= 0.0)
      {
         double cfNet = 0.0;
         for(int c = 0; c < balanceOpCount; c++)
            cfNet += (balanceOps[c].cf_type == "deposit" ? balanceOps[c].amount : -balanceOps[c].amount);
         double inferred = balance - totalClosedNetPnl - cfNet;
         if(inferred > 0.0)
         {
            startBal = MathRound(inferred * 100.0) / 100.0;
            if(StringLen(startIso) == 0)
               startIso = (earliestTradeTs > 0)
                        ? FormatServerTimeAsUtcIso((datetime)(earliestTradeTs - 1))
                        : nowIso;
         }
      }
   }
   else
   {
      // User supplied InpStartingBalance explicitly: skip matching opening deposit to avoid double-counting
      for(int c = 0; c < balanceOpCount; c++)
      {
         if(balanceOps[c].cf_type == "deposit" && MathAbs(balanceOps[c].amount - startBal) <= 0.01)
         {
            skipCfIdx = c;
            if(StringLen(startIso) == 0)
               startIso = FormatServerTimeAsUtcIso(balanceOps[c].cf_time);
            break;
         }
      }
      if(StringLen(startIso) == 0)
         startIso = (earliestTradeTs > 0)
                  ? FormatServerTimeAsUtcIso((datetime)(earliestTradeTs - 1))
                  : nowIso;
   }

   // Build cashflows JSON array (excluding initial startingBalance deposit)
   string cashflowsJson = "[";
   int cfOutCount = 0;
   for(int c = 0; c < balanceOpCount; c++)
   {
      if(c == skipCfIdx) continue;
      if(cfOutCount > 0) cashflowsJson += ",";
      cfOutCount++;
      cashflowsJson += StringFormat(
         "{\"id\":\"cashflow-%d\",\"time\":\"%s\",\"type\":\"%s\",\"amount\":%.2f}",
         cfOutCount,
         FormatServerTimeAsUtcIso(balanceOps[c].cf_time),
         balanceOps[c].cf_type,
         balanceOps[c].amount
      );
   }
   cashflowsJson += "]";

   // Cap closed trades to most recent InpMaxBackfillTrades
   int maxKeep = MathMax(50, MathMin(4000, InpMaxBackfillTrades));
   int startTradeIdx = (closedCount > maxKeep) ? (closedCount - maxKeep) : 0;
   if(startTradeIdx > 0 && startBal > 0.0)
   {
      double droppedPnl = 0.0;
      for(int d = 0; d < startTradeIdx; d++)
         droppedPnl += (closedTrades[d].profit + closedTrades[d].commission + closedTrades[d].swap);
      startBal = MathRound((startBal + droppedPnl) * 100.0) / 100.0;
      startIso = FormatServerTimeAsUtcIso(closedTrades[startTradeIdx - 1].close_ts);
   }

   // Build closedTrades JSON in chunked batches for fast string concatenation
   string tradesJson = "[";
   string chunk = "";
   int outNum = 0;
   for(int t = startTradeIdx; t < closedCount; t++)
   {
      outNum++;
      string sep = (outNum > 1) ? "," : "";
      string noteJson = (closedTrades[t].partial_closes > 1) ? "\"aggregated-partial-closes\"" : "null";
      chunk += StringFormat(
         "%s{\"id\":\"closed-%d\",\"symbol\":\"%s\",\"side\":\"%s\",\"volume\":%.4f,\"openTime\":\"%s\",\"closeTime\":\"%s\",\"openPrice\":%s,\"closePrice\":%s,\"profit\":%.2f,\"commission\":%.2f,\"swap\":%.2f,\"partialCloses\":%d,\"note\":%s}",
         sep,
         outNum,
         JsonEscape(closedTrades[t].symbol),
         closedTrades[t].side,
         closedTrades[t].volume,
         FormatServerTimeAsUtcIso(closedTrades[t].open_ts),
         FormatServerTimeAsUtcIso(closedTrades[t].close_ts),
         DoubleToString(closedTrades[t].open_price, closedTrades[t].digits),
         DoubleToString(closedTrades[t].close_price, closedTrades[t].digits),
         closedTrades[t].profit,
         closedTrades[t].commission,
         closedTrades[t].swap,
         closedTrades[t].partial_closes,
         noteJson
      );
      if((outNum % 40) == 0)
      {
         tradesJson += chunk;
         chunk = "";
      }
   }
   tradesJson += chunk + "]";

   // Build sanitized activeSignals JSON array from currently open positions (read-only)
   string activeJson = "[";
   int activeOut = 0;
   int openTotal = PositionsTotal();
   for(int p = 0; p < openTotal; p++)
   {
      ulong pTicket = PositionGetTicket(p);
      if(pTicket == 0 || !PositionSelectByTicket(pTicket)) continue;
      long pType = PositionGetInteger(POSITION_TYPE);
      string pSide = (pType == POSITION_TYPE_BUY) ? "buy" : (pType == POSITION_TYPE_SELL) ? "sell" : "";
      if(StringLen(pSide) == 0) continue;

      long pId = PositionGetInteger(POSITION_IDENTIFIER);
      string pSym = PositionGetString(POSITION_SYMBOL);
      int pDigits = (int)SymbolInfoInteger(pSym, SYMBOL_DIGITS);
      if(pDigits <= 0 || pDigits > 8) pDigits = 5;

      double pOpen = PositionGetDouble(POSITION_PRICE_OPEN);
      double pSl   = PositionGetDouble(POSITION_SL);
      double pTp   = PositionGetDouble(POSITION_TP);
      datetime pTs = (datetime)PositionGetInteger(POSITION_TIME);
      if(pOpen <= 0.0) continue;

      if(activeOut > 0) activeJson += ",";
      activeOut++;
      activeJson += StringFormat(
         "{\"id\":\"%s\",\"symbol\":\"%s\",\"side\":\"%s\",\"openTime\":\"%s\",\"openPrice\":%s,\"sl\":%s,\"tp\":%s}",
         OpaqueSignalId(pId),
         JsonEscape(pSym),
         pSide,
         FormatServerTimeAsUtcIso(pTs),
         DoubleToString(pOpen, pDigits),
         OptionalNumberJson(pSl, pDigits),
         OptionalNumberJson(pTp, pDigits)
      );
   }
   activeJson += "]";

   string startBalJson  = (startBal > 0.0) ? DoubleToString(startBal, 2) : "null";
   string startTimeJson = (startBal > 0.0 && StringLen(startIso) > 0) ? ("\"" + JsonEscape(startIso) + "\"") : "null";

   string snapshotBody =
      "{\"schemaVersion\":\"1\",\"source\":\"manual-static-export\"," +
      "\"asOf\":\"" + nowIso + "\",\"timezone\":\"UTC\",\"currency\":\"" + JsonEscape(currency) + "\"," +
      "\"account\":{\"class\":\"" + GetAccountClass() + "\",\"verified\":false,\"label\":\"" + JsonEscape(InpAccountLabel) + "\"}," +
      "\"freshness\":{\"kind\":\"static-snapshot\",\"note\":\"Read-only MT5 EA backfill snapshot with server-enforced 60-minute public delay.\"}," +
      "\"startingBalance\":" + startBalJson + ",\"startingBalanceTime\":" + startTimeJson + "," +
      "\"overview\":{\"balance\":" + DoubleToString(balance, 2) + ",\"equity\":" + DoubleToString(equity, 2) +
      ",\"balanceAsOf\":\"" + nowIso + "\",\"equityAsOf\":\"" + nowIso + "\"}," +
      "\"equitySnapshots\":[{\"time\":\"" + nowIso + "\",\"equity\":" + DoubleToString(equity, 2) + ",\"balance\":" + DoubleToString(balance, 2) + "}]," +
      "\"equitySnapshotsNote\":\"Periodic equity heartbeats recorded from read-only MT5 listener.\"," +
      "\"cashflows\":" + cashflowsJson + "," +
      "\"closedTrades\":" + tradesJson + "," +
      "\"activeSignals\":" + activeJson + "," +
      "\"warnings\":[]," +
      "\"limits\":[\"closed-positions-only\",\"inout-excluded\",\"server-enforced-60m-delay\"]}";

   string snapshotUrl = DeriveSnapshotUrl(InpEndpointUrl);
   bool ok = PostJsonToUrl(snapshotUrl, snapshotBody, "Backfill");
   if(ok)
   {
      PrintFormat("[DollyzoomSignalListener] Historical backfill synced for %s: %d closed trades, %d active signals, startBal=%s, balance=%.2f %s.",
                  InpAccountLabel, outNum, activeOut, startBalJson, balance, currency);
   }
   return ok;
}

//+------------------------------------------------------------------+
//| Real-time event handlers (/api/ingest/event)                     |
//+------------------------------------------------------------------+
void SendEquityHeartbeat()
{
   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   double balance  = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity   = AccountInfoDouble(ACCOUNT_EQUITY);
   string nowIso   = FormatUtcTimestamp(TimeGMT());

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
         FormatServerTimeAsUtcIso(openTs),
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
         FormatServerTimeAsUtcIso(openTs),
         FormatServerTimeAsUtcIso(closeTs),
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
      FormatServerTimeAsUtcIso(openTs),
      FormatUtcTimestamp(TimeGMT()),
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
   PrintFormat("[DollyzoomSignalListener] v1.02 read-only listener active for %s (backfill=%s, heartbeat=%ds).",
               InpAccountLabel, InpBackfillHistoryOnInit ? "true" : "false", interval);

   if(StringLen(InpIngestSecret) > 0)
   {
      if(InpBackfillHistoryOnInit)
      {
         if(!BackfillHistorySnapshot())
            SendEquityHeartbeat();
      }
      else
      {
         SendEquityHeartbeat();
      }
   }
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
