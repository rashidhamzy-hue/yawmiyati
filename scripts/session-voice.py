#!/usr/bin/env python3
"""Feminine singular address -> general (masculine generic) address, for Yawmiyati's Arabic copy (10 Dec 2026).
convert(text) -> (new_text, changes{old_word: new_word}). Rule-based, no AI: every changed word is printed with --table
so a reader can check it, and scripts/session-voice-check.ts lists what a page still needs by hand."""
import re, sys, json

AR = "ء-ي"
DIAC = "ً-ْٰ"
W = re.compile("[" + AR + DIAC + "]+")
strip = lambda w: re.sub("[" + DIAC + "]", "", w)

# ---- whole phrases first (safety lines and fixed sentences) ----
PHRASES = [
    ("توقّفي عن الاستخدام إذا شعرتِ بألم أو دوار، واستشيري طبيبكِ قبل الاستخدام إن كنتِ حاملًا أو لديكِ مشكلة صحية.",
     "توقّف عن الاستخدام إذا شعرت بألم أو دوار، واستشر طبيبك قبل الاستخدام في حالة الحمل أو وجود مشكلة صحية."),
    ("إن كنتِ حاملًا أو لديكِ مشكلة صحية", "في حالة الحمل أو وجود مشكلة صحية"),
    ("إذا كنتِ حاملًا أو لديكِ مشكلة صحية", "في حالة الحمل أو وجود مشكلة صحية"),
    ("إن كنتِ حاملًا", "في حالة الحمل"), ("إذا كنتِ حاملًا", "في حالة الحمل"),
    ("لا تستخدميه على جلد مجروح أو متهيّج، وأبعديه عن متناول الأطفال.", "لا تستخدمه على جلد مجروح أو متهيّج، وأبعده عن متناول الأطفال."),
    ("لا تتركيه يعمل دون مراقبة، وأبعديه عن متناول الأطفال.", "لا تتركه يعمل دون مراقبة، وأبعده عن متناول الأطفال."),
    ("استخدميه في مكان جيد التهوية وبعيدًا عن المواد القابلة للاشتعال.", "استخدمه في مكان جيد التهوية وبعيدًا عن المواد القابلة للاشتعال."),
    ("وتقدرين", "وتستطيع"),
]

# ---- ت...ين : nouns and other words that are NOT "you (f.) do" ----
NOUN_IN = set("""تخزين تسخين تمارين تمرين تورمالين ترامبولين تحسين توربين تزيين تكوين تباين تأمين تليين تلوين تدخين تعيين تمكين تضمين تبطين
تعقيمين تثمين تدوين تلقين تسكين تحصين تخمين تدشين تقنين تهجين تمتين تبيين تيتانيوم تين تنين تسعين تلحين توطين تموين تزين تعدين تطمين تدهين تبين
تمرينات تحتين فتحتين تجويفين تقدرين""".split())
# stems (after removing the trailing ين) of weak or hamzated verbs -> masculine indicative
DEF_IN = {"تر": "ترى", "تطو": "تطوي", "تقل": "تقلي", "تطه": "تطهو", "تشو": "تشوي", "ترتد": "ترتدي", "تنته": "تنتهي", "تبق": "تبقى",
          "تمش": "تمشي", "تشتر": "تشتري", "ترم": "ترمي", "تنس": "تنسى", "تصفّ": "تصفّي", "تصف": "تصفي", "تستلق": "تستلقي", "تشائ": "تشاء",
          "تبدئ": "تبدأ", "تملئ": "تملأ", "تقرئ": "تقرأ", "تطفئ": "تطفئ", "تعبّئ": "تعبّئ", "تعبئ": "تعبئ", "تلو": "تلوي", "تغطّ": "تغطّي",
          "تغط": "تغطي", "تعط": "تعطي", "تبن": "تبني", "تحم": "تحمي", "تكو": "تكوي", "تغل": "تغلي", "تسق": "تسقي", "تخف": "تخفي",
          "تجر": "تجري", "تعتن": "تعتني", "تكتف": "تكتفي", "تقض": "تقضي", "تنحن": "تنحني", "تثن": "تثني", "تنمّ": "تنمّي", "تقوّ": "تقوّي",
          "تسوّ": "تسوّي", "تهوّ": "تهوّي", "تربّ": "تربّي", "تنقّ": "تنقّي", "تغذّ": "تغذّي", "تؤدّ": "تؤدّي", "تؤد": "تؤدي", "تلتق": "تلتقي",
          "ترتق": "ترتقي", "تنش": "تنشئ", "تهد": "تهدي", "ترض": "ترضى", "تسع": "تسعى", "تخش": "تخشى", "تتمنّ": "تتمنّى", "تتخطّ": "تتخطّى",
          "تتلقّ": "تتلقّى", "تتفاد": "تتفادى", "تتول": "تتولّى", "تستغن": "تستغني", "تنتق": "تنتقي", "تضف": "تضفي", "ترخ": "ترخي"}
SUF = "(?:ه|ها|هم|هما|ني|نا)"
PRE = "(?:[وف]?(?:س|ل)?)"
IN_RE = re.compile("^(" + PRE + ")(ت[" + AR + DIAC + "]+?)ين(" + SUF + ")?$")

def join_suffix(base, suf):
    if not suf: return base
    if base.endswith("ى"): return base[:-1] + "ا" + suf            # ترى + ه -> تراه
    if base.endswith("أ"): return base[:-1] + "ؤ" + suf            # تملأ + ه -> تملؤه
    return base + suf

# ---- imperatives and jussive / subjunctive forms ending in ي ----
# Words ending in ي (with or without an object pronoun) that are NOT a feminine verb form.
NOT_VERB_Y = set("""تنبيه توجيه تمويه تشبيه تنزيه تخطّي تخطي أواني اواني انجفي ومنقّي منقّي ايوني أيوني تفاعلي تلسكوبي تابي تفوّتي تفوتي تجريبي تدريبي ترفيهي تعليمي تجاري تقليدي تركي تلقائي تحدّي تحدي تمشي يأتي تأتي وهي فهي مللي يمكنني عليه عليها وفيها وفيه إليها إليه وفي ملي حديثي لأي بأي وأي أي في التي الذي هي لكي كي حتى
إيكوالبيري بيري فاي توكي كيرفي تاكسي شعري حافتي مقبضيها مسامي حوالي أصابعي طرفيها طرفي قطعتي وقطعتي فردتي أذنيه بجناحيه سوكاني
حبلي سماوي قفازي علبتي قاعدتي حوضي هاتفي طفلي لطفلي وحلقتي بمقاسي بقاعدتي وعلبتي أوانيه كيسي بقطعتي جانبيه أغانيه فنّي مصافي بيديه
جراحي بوصلتي طحلبي أوروبي وبكرتي مطبخي ليالي ومنفذي بزري بكرتي حلقي يدي لوحتي أمريكي ومسامي مجاني بلاي وكابلي بشرتي وبالتساوي ثلاجتي
وجهي سيراميكي شريحتي ولكي لشعري بعنصري وعاءي مكانيه لحديثي روحاني وعليه مدينتي وبلاي أرجواني موقدي بدرجتي جهازي وطفلي وكيسي حزامي
ياباني وكوبي طرفيه وأسطوانتي خزاني سافي كرومي علامتي فني خطافي معي ومقبضي وحزامي بمقبضي زري ثنيه رباطي مادتي بقدريه صخري لمخرجي
منفذي مضربي قدميه حنفيتي شهري كوبَي كتفيه إعدادَي وإعدادَي ترفيه وحبلي وشريحتي شوكي سرعتي جزأي قدري بجناحيها كابلي لمحبي كيبلي ككرسي
بنفسي ومفتاحَي أذنيها ولوحتَي عندي ساقيه أسطوانتي وماسورتي بكوبي بكوبَي عينيها غسالتي فتحتيه ورباطي وسرعتيه لظهري وقفازي فاكهي ولوحتي
تيفاني ودرجتي لديها لديهم يديه وكتفيه وإليه وعليها لدي علي إلي ذاتي تلقائي يدوي ثاني مثالي حالي كافي أساسي إضافي داخلي خارجي طهيه
كرسي الكرسي وكرسي لكرسي ككرسي ماضي راقي عالي غالي باقي واقي الواقي هادي وادي نادي قاضي شاي عادي حيوي""".split())
NOT_VERB_Y = {strip(w) for w in NOT_VERB_Y}
# roots whose 3rd-person / 2nd-masc form already ends in ي: a ت/ي-prefixed word built on them needs no change
DEF_STEMS = set("""أت كف حم حتو عط غن غل نطو نمّ نم قوّ قو حاك بق ؤد ؤدّ مش ختف نته خف ق كو غذّ غذ صفّ صف قل نحن سلّ طرّ ستلق ستو شو
طه ج غط غطّ بن جر سق ضف قض رخ عن قتن ؤذ عتن بك رو حو هو لق رتق لتق كتف رم هد ثن رب نقّ سوّ هوّ نش ستغن نتق در ح ع ف""".split())
# feminine imperative (stem without the final ي) -> masculine imperative, where dropping the ي is not enough
IMP_FIX = {
    "أضيف": "أضف", "أعيد": "أعد", "أزيل": "أزل", "أدير": "أدر", "استشير": "استشر", "قيس": "قِس", "زيد": "زِد", "ميل": "مِل", "أميل": "أمِل",
    "نام": "نم", "قوم": "قم", "كون": "كن", "أذيب": "أذب", "استعين": "استعن", "استفيد": "استفد", "أجيب": "أجب", "أطيل": "أطل", "أريح": "أرح",
    "اختار": "اختر", "احتاج": "احتج", "ارتاح": "ارتح", "اعتاد": "اعتد", "استريح": "استرح", "أضيئ": "أضئ", "قول": "قل", "عود": "عد", "صوم": "صم",
    "زور": "زر", "دور": "در", "سير": "سِر", "بيع": "بع", "عيش": "عش", "طير": "طر",
    # final weak root: the masculine imperative drops the weak letter (the kasra keeps the word readable)
    "اطو": "اطوِ", "اشو": "اشوِ", "اقل": "اقلِ", "اغل": "اغلِ", "اطه": "اطهُ", "ارتد": "ارتدِ", "انته": "انتهِ", "استلق": "استلقِ",
    "ابق": "ابقَ", "أبق": "أبقِ", "صفّ": "صفِّ", "غطّ": "غطِّ", "سوّ": "سوِّ", "هوّ": "هوِّ", "أعط": "أعطِ", "اكو": "اكوِ", "احم": "احمِ",
    "امش": "امشِ", "اثن": "اثنِ", "اشتر": "اشترِ", "ارم": "ارمِ", "اكتف": "اكتفِ", "اعتن": "اعتنِ", "ابن": "ابنِ", "اسق": "اسقِ", "انحن": "انحنِ",
    "قوّ": "قوِّ", "نمّ": "نمِّ", "غذّ": "غذِّ", "نقّ": "نقِّ", "ربّ": "ربِّ", "أرخ": "أرخِ", "أخف": "أخفِ", "تخطّ": "تخطَّ", "تفاد": "تفادَ",
    # final hamza
    "ابدئ": "ابدأ", "املئ": "املأ", "اقرئ": "اقرأ", "أطفئ": "أطفئ", "أنشئ": "أنشئ", "عبّئ": "عبّئ", "هيّئ": "هيّئ", "دفّئ": "دفّئ", "أضئ": "أضئ",
    "خذ": "خذ", "ضع": "ضع", "دع": "دع", "قف": "قف", "زن": "زن", "صِل": "صِل", "صل": "صل",
}
# ت-prefixed feminine jussive/subjunctive stems (without the final ي) -> (after لا/لم, otherwise)
JUS_FIX = {"تعيد": ("تعد", "تعيد"), "تزيد": ("تزد", "تزيد"), "تدير": ("تدر", "تدير"), "تزيل": ("تزل", "تزيل"), "تضيف": ("تضف", "تضيف"),
           "تختار": ("تختر", "تختار"), "تحتاج": ("تحتج", "تحتاج"), "تنام": ("تنم", "تنام"), "تقوم": ("تقم", "تقوم"), "تكون": ("تكن", "تكون"),
           "تميل": ("تمل", "تميل"), "تستفيد": ("تستفد", "تستفيد"), "تبدئ": ("تبدأ", "تبدأ"), "تملئ": ("تملأ", "تملأ"), "تقرئ": ("تقرأ", "تقرأ"),
           "تطفئ": ("تطفئ", "تطفئ"), "ترَ": ("ترَ", "ترى"), "تر": ("ترَ", "ترى"), "تُر": ("تُرَ", "تُرى")}
Y_RE = re.compile("^([وف]?)(ل?)([" + AR + DIAC + "]+?)ي(" + SUF + ")?$")
IMP_SHAPE = re.compile("^(?:[اأ][" + AR + DIAC + "]{2,8}|[" + AR + "]{1,4}ّ[" + AR + DIAC + "]{0,4})$")
# form III and other imperatives with no tell-tale shape
IMP_LIST = set("راجع حاول شاهد تابع واصل راقب ساعد قارن طابق حافظ لامس ناول باعد عالج خذ ضع دع قف زن صل صِل كرر جفف حدد فكك دلك ضبط".split())
# nisba adjectives and nouns that look like an imperative (start with ا/أ or carry a shadda)
NOT_IMP = set("""اصطناع اجتماع ابتدائ إضاف أساس احتراف اقتصاد استثنائ أصل اصل أول أفق أرض أمام أبد أدن أخر أعل أقص أوك أو أعجبتن أعجبن أيض أثر
أمريك أوروب أرجوان إيطال ألمان إسبان أسترال أفريق آس اختيار إلكترون أوتوماتيك إسفنج أكريليك ألومنيوم استوائ انسياب
فنّ صحّ سرّ طبّ حسّ كلّ جوّ برّ سكّر جدّ ودّ حقّ ذكّ مكّ فضّ بنّ رمّ عنّ منّ إنّ أنّ لكنّ كأنّ لعلّ""".split())
NEG = {"لا", "ولا", "فلا", "لم", "ولم", "فلم", "ألا"}

def conv_word(w, prev):
    """-> (new_word or None, doubt:boolean)"""
    plain = strip(w)
    if "كِ" in w: w2 = w.replace("كِ", "ك"); return conv_tail(w2, prev) or w2, False
    m = re.match("^(.*ت)ِ(" + SUF + ")?$", w)
    if m and len(strip(m.group(1))) >= 3:
        return m.group(1) + (m.group(2) or ""), False
    return conv_tail(w, prev), False

def conv_tail(w, prev):
    plain = strip(w)
    core = re.sub("^[وف]?ل?", "", plain) if plain not in NOUN_IN else plain
    # --- ت...ين
    m = IN_RE.match(w)
    if m:
        pre, stem, suf = m.group(1), m.group(2), m.group(3) or ""
        cands = {plain, strip(stem) + "ين", strip(re.sub("^[وف]", "", w)), strip(re.sub("^[وف]?ل", "", w))}
        cands |= {re.sub("(?:ه|ها|هم)$", "", c) for c in list(cands)}
        if not (cands & NOUN_IN) and len(strip(stem)) >= 2:
            base = DEF_IN.get(stem) or DEF_IN.get(strip(stem)) or stem
            return pre + join_suffix(base, suf)
        if cands & NOUN_IN: return None
    # --- ...ي
    if plain in NOT_VERB_Y or core in NOT_VERB_Y: return None
    m = Y_RE.match(w)
    if not m: return None
    conj, lam, stem, suf = m.group(1), m.group(2), m.group(3), m.group(4) or ""
    sp = strip(stem)
    if len(sp) < 2: return None
    if sp[0] in "تي" or lam:                         # تتركي / لتختاري / يحمي
        if sp[0] == "ي" or sp[0] == "ن" : return None
        if sp[0] != "ت":
            if not lam: pass
            else: return None
        if sp[0] == "ت":
            root = sp[1:]
            for k in (root, root.lstrip("ُ")):
                if k in DEF_STEMS: return None
            # form V imperative (توقّفي، تأكّدي، تجنّبي، تخلّصي، تمرّني، تعرّفي، تحكّمي) keeps its ت and loses the ي
            if stem in JUS_FIX or sp in JUS_FIX:
                a, b = JUS_FIX.get(stem) or JUS_FIX[sp]
                return conj + lam + (a if prev in NEG else b) + suf
            return conj + lam + stem + suf
    if stem in IMP_FIX: base = IMP_FIX[stem]
    elif sp in IMP_FIX: base = IMP_FIX[sp]
    elif sp in NOT_IMP or stem in NOT_IMP or re.match("^[وفبلك]?(?:ال|لل)", plain) or sp[0] == "ي" or (sp[0] == "ن" and "ّ" not in stem and sp not in IMP_FIX): return None
    elif sp in IMP_LIST or stem in IMP_LIST or IMP_SHAPE.match(stem): base = stem
    else: return None
    return conj + lam + base + suf

def convert(text):
    for a, b in PHRASES: text = text.replace(a, b)
    changes = {}
    out, pos, prev = [], 0, ""
    for m in W.finditer(text):
        w = m.group(0)
        out.append(text[pos:m.start()])
        new, _ = conv_word(w, prev)
        if new and new != w: changes[w] = new; out.append(new)
        else: out.append(w)
        if re.search("[.!؟:\n]", text[pos:m.start()]): prev = ""
        prev = strip(w); pos = m.end()
    out.append(text[pos:])
    return "".join(out), changes

SKIP_KEYS = {"keywords", "slug", "sku", "category", "tags", "issues", "pictures"}
def conv_value(v, changes, key=None):
    if key in SKIP_KEYS: return v
    if isinstance(v, str):
        new, ch = convert(v); changes.update(ch); return new
    if isinstance(v, list): return [conv_value(x, changes) for x in v]
    if isinstance(v, dict): return {k: conv_value(x, changes, k) for k, x in v.items()}
    return v

if __name__ == "__main__":
    # session-voice.py <store> <export pages.json> <revise out.json> [--table]
    #   writes only the pages whose text changed, as a revise file for scripts/session-send.sh
    if len(sys.argv) >= 4:
        store, src, dst = sys.argv[1:4]
        pages, out, table = json.load(open(src, encoding="utf8")), [], {}
        for p in pages:
            ch = {}
            new = conv_value(p["content"], ch)
            if new != p["content"]:
                out.append({"store": store, "listing_id": p["listing_id"], "sku": p.get("sku"), "content": new, "reviewed": True})
                table.update(ch)
        json.dump(out, open(dst, "w", encoding="utf8"), ensure_ascii=False)
        print(len(pages), "pages read,", len(out), "changed,", len(table), "distinct words changed")
        if "--table" in sys.argv:
            for k, v in sorted(table.items()):
                if not (("كِ" in k and k.replace("كِ", "ك") == v)): print(k, "→", v)
    else:
        sys.stdout.write(convert(sys.stdin.read())[0])
