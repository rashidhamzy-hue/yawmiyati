#!/usr/bin/env python3
"""Writes videos.json: the scenes and the words of every video, with the words of each country.

Scene: src, at (second in the source), len (seconds in the video), speed, crop [x, y, width] in source pixels, zoom, focus, light, sound.
Text: from, to, style, y (top edge in the 1920 px picture), say {all | sa | ae | om | eg | iq}. '|' is a line break.
sa/ae/om/iq/eg words are ours; have a native reader look at ae, om, eg and iq before the first export for that country.
"""
import json
from pathlib import Path

T, C = "taager/", "creatify/"
M = "music/"


def s(src, at, len, **k): return dict(src=src, at=at, len=len, **k)


def t(a, b, style, y, **say): return {"from": a, "to": b, "style": style, "y": y, "say": say}


def end(a, y=300):
    """The offer: price and delivery first, then how to pay and what to do. Same in every ad."""
    return [t(a, a + 1.5, "price", y, all="{price}|{delivery}"), t(a + 1.5, a + 3, "cta", y, all="{cod}|{cta}")]


FRYER, WASHER, ROBOT = ("21986", "21986-glass-air-fryer"), ("19998", "19998-pressure-washer"), ("21985", "21985-window-robot")


def v(p, kind, scenes, texts, music, opening="a", version="v1"):
    return dict(sku=p[0], name=p[1], kind=kind, opening=opening, version=version, scenes=scenes, texts=texts, music=music)


G = ["sa", "ae", "om", "iq"]


def same(eg, rest, **k):                   # one wording for the four, another for Egypt
    return {**{c: rest for c in G}, "eg": eg, **k}


# Owner, 28 Dec 2026: never an AI-made before and after or cleaning result, for any product. So no c3 (mud rinsed off), p4 (foam
# rinsed off) and c5 (robot leaving a clean strip); p2 is one held frame. And no text over the TAG badge.
videos = [
    v(FRYER, "ad", [
        s(C + "c1f.mp4", 0.2, 2.2, crop=[110, 405, 824], speed=1.45, sound=.5, sound_from=C + "c1.mp4"),
        s(C + "c1f.mp4", 3.45, 1.8, crop=[250, 905, 570], speed=.9, sound=.5, sound_from=C + "c1.mp4"),
        s(T + "fryer.mp4", 50.9, 1.0, crop=[85, 0, 551], light=1),
        s(T + "fryer.mp4", 45.2, 1.0, crop=[60, 0, 551], speed=.8, light=1),
        s(C + "c6.mp4", 2.1, 3.0, crop=[232, 815, 620], sound=.4)],
      [t(0, 2.2, "hook", 272, **same("شوف أكلك وهو بيتحمّر", "شوف أكلك وهو يتحمّر")),
       t(2.2, 4.0, "line", 300, sa="تشوفه من الزجاج|بدون ما تفتحها", ae="تشوفه من الزجاج|بدون ما تفتحها", om="تشوفه من الزجاج|بدون ما تفتحها", eg="تشوفه من الإزاز|من غير ما تفتحها", iq="تشوفه من الزجاج|بدون ما تفتحها"),
       t(4.0, 6.0, "line", 300, sa="معها وعاءين|4 لتر و1.5 لتر", ae="معها وعاءين|4 لتر و1.5 لتر", om="معها وعاءين|4 لتر و1.5 لتر", eg="معاها وعاءين|4 لتر و1.5 لتر", iq="وياها وعاءين|4 لتر و1.5 لتر"), *end(6)],
      dict(src=M + "coverr-04-savoir-faire-J0zIda-preview.mp3", at=10.0), version="v2"),
    v(FRYER, "reel", [
        s(C + "p1.mp4", 0.7, 2.4), s(C + "p1.mp4", 3.1, 1.9, zoom=[1.35, 1.45], focus=[.45, .72]),
        s(C + "c2.mp4", 0.3, 3.2, speed=1.3, crop=[0, 330, 894], sound=.5),
        s(T + "fryer.mp4", 56.35, 2.2, crop=[210, 508, 430], speed=.5, light=1),
        s(C + "c6.mp4", 1.9, 2.6, crop=[60, 300, 911], speed=.75, sound=.7),
        s(C + "c6.mp4", 3.9, 2.1, crop=[232, 815, 620], speed=.55, sound=.7)],
      [t(0, 2.4, "hook", 300, sa="ليش البطاطس|تطلع طرية؟", ae="ليش البطاط|يطلع طري؟", om="ليش البطاطس|تطلع طرية؟", eg="ليه البطاطس|بتطلع طرية؟", iq="ليش البتيتة|تطلع طرية؟"),
       t(2.4, 4.3, "line", 300, sa="لأنها مكوّمة|فوق بعضها", ae="لأنه مكوّم|فوق بعضه", om="لأنها مكوّمة|فوق بعضها", eg="عشان متكوّمة|فوق بعضها", iq="لأن مكوّمة|فوق بعضها"),
       t(4.3, 7.5, "step", 300, sa="وزّعها|طبقة وحدة", ae="وزّعه|طبقة وحدة", om="وزّعها|طبقة وحدة", eg="وزّعها|طبقة واحدة", iq="وزّعها|طبقة وحدة"),
       t(7.5, 9.7, "step", 900, all="اضبط الحرارة"),
       t(9.7, 12.3, "step", 272, sa="وتابعها من الزجاج", ae="وتابعه من الزجاج", om="وتابعها من الزجاج", eg="وتابعها من الإزاز", iq="وتابعها من الزجاج"),
       t(12.3, 14.4, "line", 300, sa="جرّبها الليلة", ae="جرّبه الليلة", om="جرّبها الليلة", eg="جرّبها النهارده", iq="جرّبها الليلة")],
      dict(src=M + "coverr-15-sunshines-better--hhRzq6-preview.mp3", at=0), version="v2"),
    # 19998 is for free reels only (owner, 28 Dec 2026): both are "reel", so the ads system can never pick one as an ad.
    v(WASHER, "reel", [
        s(C + "p2.mp4", 0.3, 2.4, still=1, zoom=[1.0, 1.1], focus=[.9, .55]),
        s(C + "p2.mp4", 0.3, 1.6, still=1, zoom=[1.5, 1.65], focus=[.95, .55]),
        s(T + "washer.mp4", 34.0, 2.0, crop=[60, 0, 600], speed=.8, light=1),
        s(T + "washer.mp4", 19.3, 2.0, crop=[110, 0, 600], light=1),
        s(C + "c4.mp4", 0.1, 2.6, sound=.5),
        s(T + "washer.mp4", 60.75, 2.4, crop=[95, 0, 488], speed=.62, light=1),
        s(C + "c4.mp4", 2.4, 2.0, crop=[440, 320, 640], sound=.45)],
      [t(0, 2.4, "hook", 300, sa="لا تمسح الغبار|وهو ناشف", ae="لا تمسح الغبار|وهو ناشف", om="لا تمسح الغبار|وهو ناشف", eg="ما تمسحش التراب|وهو ناشف", iq="لا تمسح التراب|وهو يابس"),
       t(2.4, 4.0, "line", 300, sa="ممكن يخدش الصبغ", ae="ممكن يخدش الصبغ", om="ممكن يخدش الصبغ", eg="ممكن يخدش الدهان", iq="ممكن يخدش الصبغ"),
       t(4.0, 6.0, "step", 300, sa="1. رشّها بالماء أول", ae="1. رشّها بالماي أول", om="1. رشّها بالماي أول", eg="1. رشّها بالمية الأول", iq="1. رشّها بالماي أول"),
       t(6.0, 8.0, "step", 300, all="2. ركّب علبة الرغوة"),
       t(8.0, 10.6, "step", 300, all="3. غطّها بالرغوة"),
       t(10.6, 13.0, "step", 300, all="4. بدّل الرأس|واشطفها", eg="4. غيّر الراس|واشطفها"),
       t(13.0, 15.0, "line", 300, sa="وكله عند بيتك", ae="وكله عند بيتك", om="وكله عند بيتك", eg="وكله قدام بيتك", iq="وكله بباب بيتك")],
      dict(src=M + "40-the-way-i-feel-V4VxIW-preview.mp3", at=25.0), version="v2"),
    v(WASHER, "reel", [
        s(C + "c4.mp4", 0.1, 2.2, sound=.5, zoom=[1.0, 1.06], focus=[.4, .5]),
        s(T + "washer.mp4", 26.95, 1.4, crop=[100, 0, 600], speed=.7, light=1),
        s(T + "washer.mp4", 34.0, 1.2, crop=[60, 0, 600], light=1),
        s(T + "washer.mp4", 19.3, 1.2, crop=[110, 0, 600], light=1),
        s(C + "c4.mp4", 2.1, 3.0, crop=[440, 320, 640], sound=.45)],
      [t(0, 2.2, "hook", 300, sa="غطّ سيارتك رغوة", ae="غطّ سيارتك رغوة", om="غطّ سيارتك رغوة", eg="غطّي عربيتك رغوة", iq="غطّي سيارتك رغوة"),
       t(2.2, 3.6, "line", 300, sa="غسيل عند بيتك", ae="غسيل عند بيتك", om="غسيل عند بيتك", eg="غسيل قدام بيتك", iq="غسل بباب بيتك"),
       t(3.6, 6.0, "line", 300, sa="مع المسدس|وعلبة الرغوة", ae="مع المسدس|وعلبة الرغوة", om="مع المسدس|وعلبة الرغوة", eg="مع المسدس|وعلبة الرغوة", iq="ويا المسدس|وعلبة الرغوة"), *end(6)],
      dict(src=M + "coverr-get-up-on-it-like-this-1234-preview.mp3", at=8.0), opening="b", version="v2"),
    # 21985: the first ad and reel are rejected. r1, r2: the robot moving on ordinary glass, nothing on the glass changes behind it.
    v(ROBOT, "ad", [
        s(C + "r1.mp4", 0.2, 2.0),
        s(T + "robot.mp4", 18.6, 1.3, crop=[100, 0, 480], light=1),
        s(T + "robot.mp4", 93.4, 1.5, crop=[205, 365, 515], speed=.6, light=1),
        s(T + "robot.mp4", 4.35, 1.2, crop=[205, 365, 515], speed=.7, light=1),
        s(C + "r1.mp4", 2.1, 3.0)],
      [t(0, 2.0, "hook", 300, sa="يمشي على الزجاج لحاله", ae="يمشي على الزجاج بروحه", om="يمشي على الزجاج بروحه", eg="بيمشي على الإزاز لوحده", iq="يمشي على الجام وحده"),
       t(2.0, 3.3, "line", 300, all="بقماشتين ناعمتين", eg="بقماشتين ناعمين"),
       t(3.3, 4.8, "line", 300, all="وتوجّهه بالريموت"),
       t(4.8, 6.0, "line", 300, sa="وحبل أمان معه", ae="وحبل أمان وياه", om="وحبل أمان معه", eg="وحبل أمان معاه", iq="وحبل أمان وياه"), *end(6)],
      dict(src=M + "coverr-neighborhood-party-8590-preview.mp3", at=21.0), version="v2"),
    v(ROBOT, "reel", [
        s(C + "r2.mp4", 0.2, 2.6),
        s(T + "robot.mp4", 33.5, 2.0, crop=[100, 0, 480], light=1),
        s(T + "robot.mp4", 22.85, 1.8, crop=[169, 0, 551], speed=.6, light=1),
        s(T + "robot.mp4", 4.35, 2.0, crop=[205, 365, 515], speed=.55, light=1),
        s(T + "robot.mp4", 93.4, 2.0, crop=[205, 365, 515], speed=.6, light=1),
        s(C + "r1.mp4", 0.2, 3.2), s(C + "r2.mp4", 2.8, 2.0)],
      [t(0, 2.6, "hook", 300, sa="قبل لا تشغّل|روبوت الشبابيك", ae="قبل لا تشغّل|روبوت الدرايش", om="قبل لا تشغّل|روبوت الدرايش", eg="قبل ما تشغّل|روبوت الشبابيك", iq="قبل ما تشغّل|روبوت الشبابيك"),
       t(2.6, 4.6, "step", 300, all="1. ركّب القماش"),
       t(4.6, 6.4, "step", 300, all="2. رطّب القماش", eg="2. بلّل القماش"),
       t(6.4, 8.4, "step", 300, all="3. اربط حبل الأمان"),
       t(8.4, 10.4, "step", 300, all="4. شغّله بالريموت"),
       t(10.4, 13.6, "line", 300, sa="وخلّه يمشي لحاله", ae="وخلّه يمشي بروحه", om="وخلّه يمشي بروحه", eg="وسيبه يمشي لوحده", iq="وخلّيه يمشي وحده"),
       t(13.6, 15.6, "line", 300, all="وأنت ارتاح", eg="وانت ارتاح")],
      dict(src=M + "coverr-15-sunshines-better--hhRzq6-preview.mp3", at=12.0), version="v2"),
]
for x in videos:
    if x["sku"] == "21985":
        x["waits"] = "it needs the Creatify shots r1 and r2 (docs/handoff/VIDEO-PLAN-2026-12-28.md)"
H = "howto/"
howto = v((None, "how-to-order"), "reel", [
    s(H + "clip.mp4", 0, 17.0)],
    [t(0, 2.4, "hook", 290, sa="ما تدفع شي|قبل ما يوصلك", ae="ما تدفع شي|قبل ما يوصلك", om="ما تدفع شي|قبل ما يوصلك", eg="مش هتدفع حاجة|قبل ما يوصلك", iq="ما تدفع شي|قبل ما يوصلك"),
     t(2.4, 4.6, "line", 320, all="1. اضغط اطلب الآن"),
     t(4.6, 6.4, "line", 320, sa="بدون بطاقة|وبدون حساب", ae="بدون بطاقة|وبدون حساب", om="بدون بطاقة|وبدون حساب", eg="من غير بطاقة|ومن غير حساب", iq="بدون بطاقة|وبدون حساب"),
     t(6.4, 10.4, "line", 320, all="2. اكتب اسمك وعنوانك"),
     t(10.4, 12.2, "line", 320, all="3. أرسل الطلب"),
     t(12.2, 14.6, "line", 320, sa="4. نتصل بك للتأكيد", ae="4. نتصل بك للتأكيد", om="4. نتصل بك للتأكيد", eg="4. هنكلمك للتأكيد", iq="4. نتصل بيك للتأكيد"),
     t(14.6, 17.0, "line", 320, all="{cod}")],
    dict(src=M + "coverr-15-sunshines-better--hhRzq6-preview.mp3", at=0))
howto.update(sku="", card=False, version="v2")     # no name in this one until the new name is chosen
videos.append(howto)
Path(__file__).with_name("videos.json").write_text(json.dumps(videos, ensure_ascii=False, indent=1) + "\n")
print(len(videos), "videos")
