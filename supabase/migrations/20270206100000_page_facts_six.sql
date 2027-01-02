-- Six Saudi pages were checked against Taager's text and every one of its photos (2 Jan 2027, docs/handoff/SESSION-M11.md). Three change, and three questions stay open:
--   15919 power bank: Taager's own text says two different powers; the one nobody else confirms is taken off.   23155 chair: the photos show red cloth, not a beige one.
--   19571 travel adapter: the name printed on it is now stated.   Right as they are: 20079 (2600 W stands on the box), 18831 (130 W), 22593 (the page states no watts).
-- While a question is open the product is not advertised (page_questions). Undo: docs/handoff/undo/page-facts-six-undo.sql.
select public.page_copy_keep('page-facts-six', array['e0724f74-219b-4f39-ab23-369246217cde', 'c484dfe8-f64b-477f-ad95-9f511050926b', '5fe30793-9358-4394-8fbf-fde7b69c7db8']::uuid[]);
do $do$ declare r jsonb; begin
  r := public.brain_apply_corrections('sa', $json$[
 {
  "listing_id": "e0724f74-219b-4f39-ab23-369246217cde",
  "product_id": 15919,
  "was_page": "fa879b1cee90febfddbfa6349db5c222",
  "was_build": "968f0454cb4b035a6f7bc8ababab9f37",
  "was_main": "studio-dbf7eebe-e9a5-5cac-8c97-88481d734c35.jpg",
  "content": {
   "bullets": [
    "أربعة كابلات مدمجة: USB وType-C وLightning وMicro USB",
    "شحن PD بقدرة تصل إلى 22.5 واط",
    "شاشة رقمية تعرض مستوى البطارية",
    "كشاف LED مدمج للتخييم والطوارئ",
    "حزام علوي يسهّل حمله"
   ],
   "specs": [
    {
     "label": "العلامة التجارية",
     "value": "DENX"
    },
    {
     "label": "الموديل",
     "value": "DX420"
    },
    {
     "label": "السعة المعلنة",
     "value": "120000 مللي أمبير"
    },
    {
     "label": "شحن PD",
     "value": "حتى 22.5 واط"
    },
    {
     "label": "الأبعاد",
     "value": "17.5 × 10 × 7.5 سم تقريبًا"
    },
    {
     "label": "بلد الصنع",
     "value": "الصين"
    }
   ],
   "seo": {
    "slug": "denx-dx420-power-bank-120000mah",
    "title": "باور بنك DENX DX420 بسعة 120000 مللي أمبير",
    "keywords": [
     "باور بنك 120000",
     "باور بنك DENX",
     "باور بنك كبير",
     "باور بنك للرحلات",
     "باور بنك كابلات مدمجة",
     "شاحن متنقل سريع",
     "DX420",
     "power bank 120000mAh"
    ],
    "meta_description": "باور بنك DENX DX420 بسعة 120000 مللي أمبير، وأربعة كابلات مدمجة، وشاشة رقمية، وكشاف LED، وحزام للحمل في الرحلات والتخييم."
   }
  }
 },
 {
  "listing_id": "c484dfe8-f64b-477f-ad95-9f511050926b",
  "product_id": 19571,
  "was_page": "be5d8242050cfc8ae9812a90334fcc92",
  "was_build": "7f91c8a16cf0b727647601f9538268ce",
  "was_main": "5fd65a90-20dc-43c8-9db2-13e4870367b7.png",
  "content": {
   "specs": [
    {
     "label": "القدرة",
     "value": "70 واط PD"
    },
    {
     "label": "المنافذ",
     "value": "3 USB-C و1 USB-A"
    },
    {
     "label": "الكابل",
     "value": "USB-C قابل للسحب بطول 70 سم ومغناطيسي"
    },
    {
     "label": "أنواع الفيش",
     "value": "بريطاني وأمريكي وأوروبي وأسترالي"
    },
    {
     "label": "الجهد",
     "value": "100 إلى 240 فولت"
    },
    {
     "label": "الشحن السريع",
     "value": "QC وPD"
    },
    {
     "label": "الاسم المطبوع على المنتج",
     "value": "Porodo"
    },
    {
     "label": "بلد الصنع",
     "value": "الصين"
    }
   ]
  }
 },
 {
  "listing_id": "5fe30793-9358-4394-8fbf-fde7b69c7db8",
  "product_id": 23155,
  "was_page": "8ff0b4f40dbcf0f743d65b4609ab2a44",
  "was_build": "2ad696ac212b81829f9d1f9264a92c94",
  "was_main": "studio-e3140b3a-c460-425a-8769-cdd098f00d15.jpg",
  "content": {
   "bullets": [
    "مسند ظهر تُضبط زاويته بأحزمة جانبية",
    "حشوة إسفنجية بسماكة نحو 4 سم",
    "يُطوى ويُحمل من حزام علوي",
    "قماش أحمر بنقشة تراثية زرقاء وبيج",
    "مناسب للبر والحدائق والشواطئ"
   ],
   "specs": [
    {
     "label": "الأبعاد",
     "value": "88 × 44 × 50 سم"
    },
    {
     "label": "سماكة الحشوة",
     "value": "حوالي 4 سم"
    },
    {
     "label": "اللون",
     "value": "أحمر بنقشة زرقاء وبيج، والظهر والحواف بلون بيج"
    },
    {
     "label": "الخامة",
     "value": "قماش"
    }
   ]
  }
 }
]$json$::jsonb); raise notice '%', r;
  if exists (select 1 from jsonb_array_elements(r->'left_out') e where e->>'reason' <> 'not_on_the_store') then raise exception 'not corrected: %', r; end if;
end $do$;
insert into public.page_questions(store_code, listing_id, question) select 'sa', l.id, q.question from (values
  ('e0724f74-219b-4f39-ab23-369246217cde'::uuid, '15919: does it charge with 66 or 22.5 watts at most? Taager''s text says both.'),
  ('089f3127-ba3c-478f-a972-1da252e12531', '22593: 1200 watts as in Taager''s text, or 120 watts as printed on the box in its photo?'),
  ('c484dfe8-f64b-477f-ad95-9f511050926b', '19571: Porodo is printed on it. Is it a genuine Porodo? Taager''s page does not prove it.')) q(id, question) join public.country_listings l on (l.store_code, l.id) = ('sa', q.id) on conflict do nothing;
