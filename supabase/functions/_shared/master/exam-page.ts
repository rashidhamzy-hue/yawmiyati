// A made-up page of facts for the exam and the tests (docs/handoff/MASTER-AGENT.md): no figure of the real stores.
import type { MasterFacts } from "./answers.ts";
export const EXAM_PAGE: MasterFacts = {
 "now": "2027-02-16T08:00:00.000Z",
 "week": {
  "week": "2027-02-15",
  "says": "3 tasks on your list are late. I put too much on your days.",
  "wants": "Fewer tasks a day."
 },
 "state": {
  "looked_at": "2027-02-16T07:55:00.000Z",
  "all": {
   "pause": {
    "v": null,
    "source": "the catalogue pause",
    "at": "2027-02-16T07:55:00.000Z"
   },
   "limits": {
    "v": [
     {
      "item": "database",
      "used": 281,
      "limit": 500,
      "unit": "MB",
      "percent": 56,
      "how": "read"
     },
     {
      "item": "site_requests",
      "used": 41200,
      "limit": 100000,
      "unit": "requests",
      "percent": 41,
      "how": "read"
     },
     {
      "item": "emails",
      "used": null,
      "limit": 3000,
      "unit": "e-mails",
      "percent": null,
      "how": "none"
     }
    ],
    "source": "the watcher",
    "at": "2027-02-16T06:00:00Z"
   },
   "ai": {
    "v": {
     "paused": true,
     "today_usd": 0,
     "month_usd": 0.42,
     "reached": false
    },
    "source": "the AI cost list",
    "at": "2027-02-16T07:55:00.000Z"
   },
   "database_mb": {
    "v": 281,
    "source": "the database",
    "at": "2027-02-16T07:55:00.000Z"
   },
   "questions_open": {
    "v": 1,
    "source": "Telegram buttons",
    "at": "2027-02-16T07:55:00.000Z"
   },
   "problems": {
    "v": [],
    "source": "the list of problems",
    "at": "2027-02-16T07:55:00.000Z"
   }
  },
  "stores": {
   "sa": {
    "made_at": "2027-02-16T07:55:00.000Z",
    "ordering": {
     "v": {
      "open": true,
      "shown": true,
      "test_window": null,
      "quiet": true
     },
     "source": "the store's switch",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "gate": {
     "v": [],
     "source": "the launch gate",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "on_sale": {
     "v": 1011,
     "source": "the shop's own list",
     "at": "2027-02-16T02:10:00Z"
    },
    "orders_today": {
     "v": 7,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_yesterday": {
     "v": 23,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_30d": {
     "v": {
      "delivered": 61,
      "refused": 14,
      "placed": 30,
      "unreachable": 9
     },
     "source": "orders and their state at Taager",
     "at": "2027-02-16T06:30:00Z"
    },
    "held": {
     "v": {
      "n": 3,
      "oldest": "2027-02-16T05:10:00Z"
     },
     "source": "orders waiting for you",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "not_sent": {
     "v": 0,
     "source": "orders not yet at the order site",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "stock": {
     "v": {
      "control": true,
      "nearly_out": 12,
      "sold_out": 31
     },
     "source": "Taager's last figures",
     "at": "2027-02-16T03:00:00Z"
    },
    "sync": {
     "v": {
      "last": "2027-02-16T03:00:00Z",
      "hours": 5,
      "step": "fresh",
      "rhythm": "auto",
      "due": "none",
      "why": "Once a day."
     },
     "source": "the sync rhythm",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "prices": {
     "v": {
      "flags": 0,
      "products": 1011,
      "aligned_at": "2027-01-12T01:30:00Z",
      "armed": true
     },
     "source": "the nightly price check",
     "at": "2027-02-16T01:31:00Z"
    },
    "offers": {
     "v": {
      "free_delivery": 1,
      "quantity": 44
     },
     "source": "offers",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "rate": {
     "v": 3.75,
     "source": "the rate of 2027-02-01",
     "at": "2027-02-01T09:00:00Z"
    },
    "ads": {
     "v": {
      "live": true,
      "running": 4,
      "spent_yesterday_usd": 61.5
     },
     "source": "ads",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "messages": {
     "v": 2,
     "source": "customer messages",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "cases": {
     "v": {
      "open": 3,
      "late": 1
     },
     "source": "customer cases",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "problems": {
     "v": [],
     "source": "the list of problems",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "visits_yesterday": {
     "v": 1840,
     "source": "visits (a sample, counted up)",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "night": {
     "v": {
      "ok": true,
      "failed": []
     },
     "source": "the last night",
     "at": "2027-02-16T01:35:00Z"
    }
   },
   "ae": {
    "made_at": "2027-02-16T07:55:00.000Z",
    "ordering": {
     "v": {
      "open": true,
      "shown": true,
      "test_window": null,
      "quiet": true
     },
     "source": "the store's switch",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "gate": {
     "v": [],
     "source": "the launch gate",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "on_sale": {
     "v": 96,
     "source": "the shop's own list",
     "at": "2027-02-16T02:10:00Z"
    },
    "orders_today": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_yesterday": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_30d": {
     "v": {},
     "source": "orders and their state at Taager",
     "at": "2027-02-16T06:30:00Z"
    },
    "held": {
     "v": {
      "n": 0,
      "oldest": null
     },
     "source": "orders waiting for you",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "not_sent": {
     "v": 0,
     "source": "orders not yet at the order site",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "stock": {
     "v": {
      "control": true,
      "nearly_out": 1,
      "sold_out": 2
     },
     "source": "Taager's last figures",
     "at": "2027-02-15T09:00:00Z"
    },
    "sync": {
     "v": {
      "last": "2027-02-15T09:00:00Z",
      "hours": 5,
      "step": "fresh",
      "rhythm": "auto",
      "due": "quick",
      "why": "Once a day."
     },
     "source": "the sync rhythm",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "prices": {
     "v": {
      "flags": 0,
      "products": 96,
      "aligned_at": "2027-01-12T01:30:00Z",
      "armed": true
     },
     "source": "the nightly price check",
     "at": "2027-02-16T01:31:00Z"
    },
    "offers": {
     "v": {},
     "source": "offers",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "rate": {
     "v": 3.6725,
     "source": "the rate of 2027-02-01",
     "at": "2027-02-01T09:00:00Z"
    },
    "ads": {
     "v": {
      "live": true,
      "running": 1,
      "spent_yesterday_usd": 8
     },
     "source": "ads",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "messages": {
     "v": 0,
     "source": "customer messages",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "cases": {
     "v": {
      "open": 0,
      "late": 0
     },
     "source": "customer cases",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "problems": {
     "v": [
      {
       "kind": "order_site",
       "since": "2027-02-16T06:20:00Z"
      }
     ],
     "source": "the list of problems",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "visits_yesterday": {
     "v": 64,
     "source": "visits (a sample, counted up)",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "night": {
     "v": {
      "ok": true,
      "failed": []
     },
     "source": "the last night",
     "at": "2027-02-16T01:35:00Z"
    }
   },
   "om": {
    "made_at": "2027-02-16T07:55:00.000Z",
    "ordering": {
     "v": {
      "open": false,
      "shown": true,
      "test_window": null,
      "quiet": null
     },
     "source": "the store's switch",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "gate": {
     "v": [
      {
       "line": "stock_control",
       "why": "off"
      },
      {
       "line": "test_order",
       "why": "none"
      }
     ],
     "source": "the launch gate",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "on_sale": {
     "v": 90,
     "source": "the shop's own list",
     "at": "2027-02-16T02:10:00Z"
    },
    "orders_today": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_yesterday": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_30d": {
     "v": {},
     "source": "orders and their state at Taager",
     "at": "2027-02-16T06:30:00Z"
    },
    "held": {
     "v": {
      "n": 0,
      "oldest": null
     },
     "source": "orders waiting for you",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "not_sent": {
     "v": 0,
     "source": "orders not yet at the order site",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "stock": {
     "v": {
      "control": false,
      "nearly_out": 0,
      "sold_out": 0
     },
     "source": "Taager's last figures",
     "at": "2027-02-10T09:00:00Z"
    },
    "sync": {
     "v": {
      "last": "2027-02-10T09:00:00Z",
      "hours": 5,
      "step": "fresh",
      "rhythm": "off",
      "due": "none",
      "why": "The rhythm is off: nothing is asked of you."
     },
     "source": "the sync rhythm",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "prices": {
     "v": {
      "flags": 0,
      "products": 90,
      "aligned_at": null,
      "armed": true
     },
     "source": "the nightly price check",
     "at": "2027-02-16T01:31:00Z"
    },
    "offers": {
     "v": {},
     "source": "offers",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "rate": {
     "v": 0.3845,
     "source": "the rate of 2027-02-01",
     "at": "2027-02-01T09:00:00Z"
    },
    "ads": {
     "v": {
      "live": false,
      "running": 0,
      "spent_yesterday_usd": 0
     },
     "source": "ads",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "messages": {
     "v": 0,
     "source": "customer messages",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "cases": {
     "v": {
      "open": 0,
      "late": 0
     },
     "source": "customer cases",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "problems": {
     "v": [],
     "source": "the list of problems",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "visits_yesterday": {
     "v": 12,
     "source": "visits (a sample, counted up)",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "night": {
     "v": {
      "ok": true,
      "failed": []
     },
     "source": "the last night",
     "at": "2027-02-16T01:35:00Z"
    }
   },
   "eg": {
    "made_at": "2027-02-16T07:55:00.000Z",
    "ordering": {
     "v": {
      "open": false,
      "shown": true,
      "test_window": null,
      "quiet": null
     },
     "source": "the store's switch",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "gate": {
     "v": [
      {
       "line": "stock_control",
       "why": "off"
      }
     ],
     "source": "the launch gate",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "on_sale": {
     "v": 255,
     "source": "the shop's own list",
     "at": "2027-02-16T02:10:00Z"
    },
    "orders_today": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_yesterday": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_30d": {
     "v": {},
     "source": "orders and their state at Taager",
     "at": "2027-02-16T06:30:00Z"
    },
    "held": {
     "v": {
      "n": 0,
      "oldest": null
     },
     "source": "orders waiting for you",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "not_sent": {
     "v": 0,
     "source": "orders not yet at the order site",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "stock": {
     "v": {
      "control": false,
      "nearly_out": 0,
      "sold_out": 0
     },
     "source": "Taager's last figures",
     "at": "2027-02-10T09:00:00Z"
    },
    "sync": {
     "v": {
      "last": "2027-02-10T09:00:00Z",
      "hours": 5,
      "step": "fresh",
      "rhythm": "off",
      "due": "none",
      "why": "The rhythm is off: nothing is asked of you."
     },
     "source": "the sync rhythm",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "prices": {
     "v": {
      "flags": 0,
      "products": 255,
      "aligned_at": null,
      "armed": true
     },
     "source": "the nightly price check",
     "at": "2027-02-16T01:31:00Z"
    },
    "offers": {
     "v": {},
     "source": "offers",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "rate": {
     "v": 51,
     "source": "the rate of 2027-02-01",
     "at": "2027-02-01T09:00:00Z"
    },
    "ads": {
     "v": {
      "live": false,
      "running": 0,
      "spent_yesterday_usd": 0
     },
     "source": "ads",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "messages": {
     "v": 0,
     "source": "customer messages",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "cases": {
     "v": {
      "open": 0,
      "late": 0
     },
     "source": "customer cases",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "problems": {
     "v": [],
     "source": "the list of problems",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "visits_yesterday": {
     "v": 22,
     "source": "visits (a sample, counted up)",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "night": {
     "v": {
      "ok": false,
      "failed": [
       "price_audit"
      ]
     },
     "source": "the last night",
     "at": "2027-02-16T01:35:00Z"
    }
   },
   "iq": {
    "made_at": "2027-02-16T07:55:00.000Z",
    "ordering": {
     "v": {
      "open": false,
      "shown": true,
      "test_window": null,
      "quiet": null
     },
     "source": "the store's switch",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "gate": {
     "v": [
      {
       "line": "backup",
       "why": "old"
      }
     ],
     "source": "the launch gate",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "on_sale": {
     "v": 219,
     "source": "the shop's own list",
     "at": "2027-02-16T02:10:00Z"
    },
    "orders_today": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_yesterday": {
     "v": 0,
     "source": "orders",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "orders_30d": {
     "v": {},
     "source": "orders and their state at Taager",
     "at": "2027-02-16T06:30:00Z"
    },
    "held": {
     "v": {
      "n": 0,
      "oldest": null
     },
     "source": "orders waiting for you",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "not_sent": {
     "v": 0,
     "source": "orders not yet at the order site",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "stock": {
     "v": {
      "control": false,
      "nearly_out": 0,
      "sold_out": 0
     },
     "source": "Taager's last figures",
     "at": "2027-02-10T09:00:00Z"
    },
    "sync": {
     "v": {
      "last": "2027-02-10T09:00:00Z",
      "hours": 5,
      "step": "fresh",
      "rhythm": "off",
      "due": "none",
      "why": "The rhythm is off: nothing is asked of you."
     },
     "source": "the sync rhythm",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "prices": {
     "v": {
      "flags": 0,
      "products": 219,
      "aligned_at": null,
      "armed": true
     },
     "source": "the nightly price check",
     "at": "2027-02-16T01:31:00Z"
    },
    "offers": {
     "v": {},
     "source": "offers",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "rate": {
     "v": 1515,
     "source": "the rate of 2027-02-01",
     "at": "2027-02-01T09:00:00Z"
    },
    "ads": {
     "v": {
      "live": false,
      "running": 0,
      "spent_yesterday_usd": 0
     },
     "source": "ads",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "messages": {
     "v": 0,
     "source": "customer messages",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "cases": {
     "v": {
      "open": 0,
      "late": 0
     },
     "source": "customer cases",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "problems": {
     "v": [],
     "source": "the list of problems",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "visits_yesterday": {
     "v": 9,
     "source": "visits (a sample, counted up)",
     "at": "2027-02-16T07:55:00.000Z"
    },
    "night": {
     "v": {
      "ok": true,
      "failed": []
     },
     "source": "the last night",
     "at": "2027-02-16T01:35:00Z"
    }
   }
  }
 },
 "tasks": [
  {
   "ref": "task:9",
   "goal": "Write down what Taager paid",
   "who": "owner",
   "store": null,
   "due_at": "2027-02-22T10:00:00Z",
   "state": "open",
   "next_at": null
  },
  {
   "ref": "held:sa",
   "goal": "Decide 3 waiting orders",
   "who": "owner",
   "store": "sa",
   "due_at": null,
   "state": "open",
   "next_at": null
  }
 ],
 "today": {
  "day": "2027-02-16",
  "stage": "season",
  "words": "Ramadan: more visitors, slower delivery.",
  "later": 0,
  "minutes": 28,
  "paused": false,
  "yesterday": "2027-02-15",
  "week": null,
  "made_at": "2027-02-16T04:30:00Z",
  "tasks": [
   {
    "ref": "held",
    "at": "09:00",
    "minutes": 4,
    "goal": "Decide the waiting orders",
    "steps": [
     "Telegram: type orders",
     "Tap Send to Taager or Cancel under each"
    ],
    "stores": [
     "sa"
    ],
    "skill": "orders"
   },
   {
    "ref": "plan:sync",
    "at": "10:00",
    "minutes": 14,
    "goal": "Taager sync",
    "steps": [
     "Chrome: taager.com, products page, signed in",
     "Click the bookmark Taager sync and leave both tabs open"
    ],
    "stores": [
     "ae"
    ],
    "skill": "stock"
   },
   {
    "ref": "plan:ads_look",
    "at": "12:30",
    "minutes": 10,
    "goal": "Look at yesterday's ads",
    "steps": [
     "/admin → Marketing → Ads"
    ],
    "stores": [],
    "skill": "ads"
   }
  ]
 },
 "skills": [
  {
   "name": "Product research",
   "state": "works"
  },
  {
   "name": "Catalogue",
   "state": "works"
  },
  {
   "name": "Ranking",
   "state": "works"
  },
  {
   "name": "Pricing and offers",
   "state": "works"
  },
  {
   "name": "Taager and stock",
   "state": "works"
  },
  {
   "name": "Orders",
   "state": "works"
  },
  {
   "name": "Customer support",
   "state": "works"
  },
  {
   "name": "Customers and risk",
   "state": "works"
  },
  {
   "name": "Finance",
   "state": "works"
  },
  {
   "name": "Analytics",
   "state": "works"
  },
  {
   "name": "Ads",
   "state": "works"
  },
  {
   "name": "Social content",
   "state": "works"
  },
  {
   "name": "Video and Reels",
   "state": "works"
  },
  {
   "name": "SEO and AI assistants",
   "state": "works"
  },
  {
   "name": "Watch and faults",
   "state": "works"
  },
  {
   "name": "Calendar and seasons",
   "state": "works"
  },
  {
   "name": "Owner planner",
   "state": "works"
  },
  {
   "name": "Practice and proof",
   "state": "works"
  }
 ],
 "calendar": [
  {
   "name": "Ramadan",
   "starts": "2027-02-08",
   "ends": "2027-03-08",
   "stores": null
  },
  {
   "name": "Founding Day",
   "starts": "2027-02-20",
   "ends": "2027-02-23",
   "stores": [
    "sa"
   ]
  },
  {
   "name": "Eid al-Fitr",
   "starts": "2027-03-09",
   "ends": "2027-03-11",
   "stores": null
  }
 ],
 "outcomes": [
  {
   "decision": "night:sa:2027-02-08:price_change",
   "days": 7,
   "at": "2027-02-16T02:15:00Z",
   "words": "7 days before and after: views 2100 → 2290, carts 88 → 104, orders 31 → 36, delivered 12 → 15."
  }
 ],
 "research": [
  {
   "question": "What do other shops charge today for our first products in Saudi Arabia?",
   "needed_by": "2027-03-01",
   "state": "planned",
   "opens_on": "2027-02-20"
  }
 ],
 "decisions": [
  {
   "at": "2027-02-16T01:30:00Z",
   "by": "night",
   "store": "sa",
   "what": "14 prices moved",
   "why": "the nightly rules",
   "undo": "/admin → Products → the product → its price"
  },
  {
   "at": "2027-02-15T14:20:00Z",
   "by": "master",
   "store": "sa",
   "what": "Ad stopped: laundry basket",
   "why": "it spent its limit without a delivered order",
   "undo": "/admin → Marketing → Ads → start it again (your tap)"
  },
  {
   "at": "2027-02-15T10:00:00Z",
   "by": "owner",
   "store": "sa",
   "what": "Order sent to Taager",
   "why": "your press in Telegram",
   "undo": "the same place"
  }
 ],
 "knowledge": [
  {
   "key": "prices:similar",
   "says": "Similar stores (other Taager sellers) are watched in Saudi Arabia only. They are never proof that a price is good.",
   "sure": "proven",
   "cases": null,
   "skill": "pricing",
   "store": "sa",
   "source": "SESSION-M2.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "taager:bookmark15",
   "says": "The sync bookmark of version 15 has never met the real Taager. Its first run is the proof.",
   "sure": "proven",
   "cases": null,
   "skill": "stock",
   "store": null,
   "source": "SESSION-M3.md, section 5",
   "seen_on": "2027-01-01"
  },
  {
   "key": "limits:cloudflare",
   "says": "The free Cloudflare plan ends at 100,000 requests a day, which is about 1,300 to 1,500 visitors with five pages each.",
   "sure": "proven",
   "cases": null,
   "skill": "watch",
   "store": null,
   "source": "SESSION-K.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "limits:backup",
   "says": "A whole backup uses about 230 MB of the 5 GB a month. One a day at most.",
   "sure": "proven",
   "cases": null,
   "skill": "watch",
   "store": null,
   "source": "SESSION-K.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "prices:comparison",
   "says": "A comparison with another shop counts for 30 days.",
   "sure": "proven",
   "cases": null,
   "skill": "pricing",
   "store": null,
   "source": "SESSION-M2.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "speed:picture",
   "says": "The main picture shows within 2.5 seconds on a phone.",
   "sure": "proven",
   "cases": null,
   "skill": "search",
   "store": null,
   "source": "SESSION-L.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "pages:slow_line",
   "says": "What jumps on a page shows only on a slow line and while scrolling.",
   "sure": "proven",
   "cases": null,
   "skill": "analytics",
   "store": null,
   "source": "SESSION-M10.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "apps:storage",
   "says": "Inside TikTok, Snapchat and Instagram some phones refuse storage. The ad's name and the order number then travel with the tab.",
   "sure": "proven",
   "cases": null,
   "skill": "ads",
   "store": null,
   "source": "SESSION-M9.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "search:closed",
   "says": "The store is closed to search engines until you open it. No visitor can come from Google before that.",
   "sure": "proven",
   "cases": null,
   "skill": "search",
   "store": null,
   "source": "SEARCH-OPENING-DAY.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "quiet:first",
   "says": "In a quiet opening every order of a phone without a delivered order waits for your tap.",
   "sure": "proven",
   "cases": null,
   "skill": "customers",
   "store": null,
   "source": "QUIET-OPENING.md",
   "seen_on": "2027-01-01"
  },
  {
   "key": "night:alone",
   "says": "Nothing heavy runs beside the nightly work: every read then takes twice as long.",
   "sure": "proven",
   "cases": null,
   "skill": "watch",
   "store": null,
   "source": "SESSION-38.md",
   "seen_on": "2026-12-31"
  },
  {
   "key": "taager:second_phone",
   "says": "Whether Taager shows the second phone number of an order is not known. The first real test order must look at it.",
   "sure": "likely",
   "cases": null,
   "skill": "orders",
   "store": null,
   "source": "G1-RUN-SHEET-UAE.md",
   "seen_on": "2026-12-30"
  },
  {
   "key": "taager:rewrites",
   "says": "Taager rewrites products under the same number: new text, new photos, sometimes a newer model. After a sync, pages whose photos all changed must be read again.",
   "sure": "proven",
   "cases": null,
   "skill": "catalogue",
   "store": null,
   "source": "PAGE-FIGURES.md",
   "seen_on": "2026-12-30"
  },
  {
   "key": "taager:offers",
   "says": "Only offers that Taager itself lists are shown, plus our free delivery. Nobody has yet seen Taager charge one of them: the first test orders prove it.",
   "sure": "proven",
   "cases": null,
   "skill": "pricing",
   "store": null,
   "source": "TAAGER-ONLY-OFFERS-2027-01-02.md",
   "seen_on": "2026-12-29"
  },
  {
   "key": "ads:delivered",
   "says": "An ad is judged by our own delivered orders, never by looks or clicks.",
   "sure": "proven",
   "cases": null,
   "skill": "ads",
   "store": null,
   "source": "CLAUDE.md, section 3",
   "seen_on": "2026-12-28"
  },
  {
   "key": "egypt:fee",
   "says": "Egypt has one delivery fee for the whole country.",
   "sure": "proven",
   "cases": null,
   "skill": "pricing",
   "store": "eg",
   "source": "OFFERS-SYSTEM.md",
   "seen_on": "2026-12-26"
  },
  {
   "key": "build:one_store",
   "says": "Bulk work goes one store at a time. Five at once timed the database out.",
   "sure": "proven",
   "cases": null,
   "skill": "research",
   "store": null,
   "source": "CLAUDE.md, section 3",
   "seen_on": "2026-12-10"
  },
  {
   "key": "taager:no_api",
   "says": "Taager has no API. Its catalogue reaches us only through your Chrome bookmarks.",
   "sure": "proven",
   "cases": null,
   "skill": "stock",
   "store": null,
   "source": "CLAUDE.md, section 1",
   "seen_on": "2026-12-10"
  },
  {
   "key": "orders:sa",
   "skill": "orders",
   "store": "sa",
   "says": "Of 84 finished orders 73% were delivered, 17% refused at the door, 11% did not answer Taager's call. Half of the delivered ones arrived within 4.0 days.",
   "sure": "proven",
   "cases": 84,
   "source": "orders and their state at Taager",
   "seen_on": "2027-02-16"
  },
  {
   "key": "orders:ae",
   "skill": "orders",
   "store": "ae",
   "says": "Too early: 4 orders and 310 looks at products in 30 days. It takes 30 orders before this says anything.",
   "sure": "too_early",
   "cases": 4,
   "source": "orders and product figures",
   "seen_on": "2027-02-16"
  },
  {
   "key": "product:sa:1",
   "skill": "ranking",
   "store": "sa",
   "says": "\"Laundry basket\": 640 looks, 41 carts. It sells when it is seen.",
   "sure": "likely",
   "cases": 640,
   "source": "product figures",
   "seen_on": "2027-02-16"
  },
  {
   "key": "search:sa:خيمة",
   "skill": "search",
   "store": "sa",
   "says": "Searched 9 times and not found: \"خيمة\".",
   "sure": "likely",
   "cases": 9,
   "source": "searches",
   "seen_on": "2027-02-16"
  }
 ]
} as unknown as MasterFacts;
