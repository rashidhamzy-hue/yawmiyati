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


def v(p, kind, scenes, texts, music, opening="A", version="v1"):
    return dict(sku=p[0], name=p[1], kind=kind, opening=opening, version=version, scenes=scenes, texts=texts, music=music)


videos = [
    v(FRYER, "ad", [
        s(C + "c1f.mp4", 0.2, 2.0, crop=[110, 455, 824], speed=1.5, sound=.5, sound_from=C + "c1.mp4"),
        s(T + "fryer.mp4", 50.45, 2.2, crop=[85, 0, 551], speed=.9, light=1),
        s(T + "fryer.mp4", 44.9, 1.8, crop=[60, 0, 551], speed=.6, light=1),
        s(C + "c6.mp4", 1.0, 3.0, crop=[180, 640, 716], speed=1.3, sound=.4)],
      [t(0, 2.0, "hook", 300, sa="شوف أكلك وهو يتحمّر", ae="شوف أكلك وهو يتحمّر", om="شوف أكلك وهو يتحمّر", eg="شوف أكلك وهو بيتحمّر", iq="شوف أكلك وهو يتحمّر"),
       t(2.0, 4.2, "line", 300, all="وعاء كبير للعائلة|4 لتر"),
       t(4.2, 6.0, "line", 300, all="ووعاء صغير|1.5 لتر"), *end(6)],
      dict(src=M + "coverr-04-savoir-faire-J0zIda-preview.mp3", at=10.0)),
    v(FRYER, "reel", [
        s(C + "p1.mp4", 0.7, 2.4), s(C + "p1.mp4", 3.1, 1.9, zoom=[1.35, 1.45], focus=[.45, .72]),
        s(C + "c2.mp4", 0.3, 3.2, speed=1.3, crop=[0, 330, 894], sound=.5),
        s(T + "fryer.mp4", 56.35, 2.2, crop=[210, 508, 430], speed=.5, light=1),
        s(C + "c6.mp4", 0.2, 3.2, crop=[60, 300, 911], speed=1.1, sound=.7),
        s(C + "c6.mp4", 3.7, 2.1, crop=[180, 700, 686], speed=.65, sound=.7)],
      [t(0, 2.4, "hook", 300, sa="ليش البطاطس|تطلع طرية؟", ae="ليش البطاط|يطلع طري؟", om="ليش البطاطس|تطلع طرية؟", eg="ليه البطاطس|بتطلع طرية؟", iq="ليش البتيتة|تطلع طرية؟"),
       t(2.4, 4.3, "line", 300, sa="لأنها مكوّمة|فوق بعضها", ae="لأنه مكوّم|فوق بعضه", om="لأنها مكوّمة|فوق بعضها", eg="عشان متكوّمة|فوق بعضها", iq="لأن مكوّمة|فوق بعضها"),
       t(4.3, 7.5, "step", 300, sa="وزّعها|طبقة وحدة", ae="وزّعه|طبقة وحدة", om="وزّعها|طبقة وحدة", eg="وزّعها|طبقة واحدة", iq="وزّعها|طبقة وحدة"),
       t(7.5, 9.7, "step", 900, all="اضبط الحرارة"),
       t(9.7, 12.9, "step", 300, sa="وتابعها من الزجاج", ae="وتابعه من الزجاج", om="وتابعها من الزجاج", eg="وتابعها من الزجاج", iq="وتابعها من الزجاج"),
       t(12.9, 15.0, "line", 300, sa="جرّبها الليلة", ae="جرّبه الليلة", om="جرّبها الليلة", eg="جرّبها النهارده", iq="جرّبها الليلة")],
      dict(src=M + "coverr-15-sunshines-better--hhRzq6-preview.mp3", at=0)),
    v(WASHER, "ad", [
        s(C + "c3.mp4", 0.0, 2.0, speed=1.4, sound=.6, zoom=[1.12, 1.0], focus=[.3, .6]),
        s(C + "c4.mp4", 0.6, 2.1, speed=1.2, sound=.5, zoom=[1.0, 1.08], focus=[.4, .5]),
        s(T + "washer.mp4", 60.95, 1.9, crop=[95, 0, 488], speed=.65, light=1),
        s(C + "p4.mp4", 1.6, 1.5, speed=1.2, sound=.45),
        s(C + "c4.mp4", 3.2, 1.5, crop=[300, 550, 765], sound=.45)],
      [t(0, 2.0, "hook", 300, sa="شوف الغبار|وهو ينزل", ae="شوف الغبار|وهو ينزل", om="شوف الغبار|وهو ينزل", eg="شوف التراب|وهو بينزل", iq="شوف التراب|وهو ينزل"),
       t(2.0, 4.1, "line", 300, sa="رغوة وغسيل|عند باب بيتك", ae="رغوة وغسيل|عند باب بيتك", om="رغوة وغسيل|عند باب بيتك", eg="رغوة وغسيل|قدام بيتك", iq="رغوة وغسل|بباب بيتك"),
       t(4.1, 6.0, "line", 300, sa="مع المسدس|وعلبة الرغوة", ae="مع المسدس|وعلبة الرغوة", om="مع المسدس|وعلبة الرغوة", eg="مع المسدس|وعلبة الرغوة", iq="ويا المسدس|وعلبة الرغوة"), *end(6)],
      dict(src=M + "coverr-get-up-on-it-like-this-1234-preview.mp3", at=8.0)),
    v(WASHER, "reel", [
        s(C + "p2.mp4", 0.0, 2.2, speed=.8), s(C + "p2.mp4", 1.75, 1.6, speed=.6, zoom=[1.5, 1.6], focus=[.4, .72]),
        s(C + "c3.mp4", 0.1, 2.8, speed=1.2, sound=.6),
        s(T + "washer.mp4", 60.95, 2.0, crop=[95, 0, 488], speed=.62, light=1),
        s(C + "c4.mp4", 0.3, 2.8, speed=1.2, sound=.5),
        s(C + "p4.mp4", 0.3, 2.6, speed=1.2, sound=.5),
        s(C + "p4.mp4", 3.5, 2.0, speed=.8, sound=.4, zoom=[1.0, 1.08])],
      [t(0, 2.2, "hook", 300, sa="لا تمسح الغبار|وهو ناشف", ae="لا تمسح الغبار|وهو ناشف", om="لا تمسح الغبار|وهو ناشف", eg="ما تمسحش التراب|وهو ناشف", iq="لا تمسح التراب|وهو يابس"),
       t(2.2, 3.8, "line", 300, sa="ممكن يخدش الصبغ", ae="ممكن يخدش الصبغ", om="ممكن يخدش الصبغ", eg="ممكن يخدش الدهان", iq="ممكن يخدش الصبغ"),
       t(3.8, 6.6, "step", 300, sa="1. ماء أول", ae="1. ماي أول", om="1. ماي أول", eg="1. المية الأول", iq="1. الماي أول"),
       t(6.6, 8.6, "step", 300, all="2. ركّب علبة الرغوة"),
       t(8.6, 11.4, "step", 300, all="3. غطّها بالرغوة"),
       t(11.4, 14.0, "step", 300, sa="4. اشطفها من فوق لتحت", ae="4. اشطفها من فوق لتحت", om="4. اشطفها من فوق لتحت", eg="4. اشطفها من فوق لتحت", iq="4. اشطفها من فوق لجوه"),
       t(14.0, 16.0, "line", 300, sa="وكله عند بيتك", ae="وكله عند بيتك", om="وكله عند بيتك", eg="وكله قدام بيتك", iq="وكله بباب بيتك")],
      dict(src=M + "40-the-way-i-feel-V4VxIW-preview.mp3", at=25.0)),
    v(ROBOT, "ad", [
        s(C + "c5.mp4", 0.3, 2.0, crop=[190, 60, 760], speed=1.6),
        s(T + "robot.mp4", 90.0, 2.3, crop=[205, 365, 515], speed=1.0, light=1),
        s(T + "robot.mp4", 93.4, 1.7, crop=[205, 365, 515], speed=.6, light=1),
        s(C + "c5.mp4", 2.0, 3.0, crop=[130, 40, 880], speed=1.0)],
      [t(0, 2.0, "hook", 300, sa="يمشي على الزجاج لحاله", ae="يمشي على الزجاج بروحه", om="يمشي على الزجاج بروحه", eg="بيمشي على الإزاز لوحده", iq="يمشي على الجام وحده"),
       t(2.0, 4.3, "line", 300, sa="ينظّف وهو يتحرك", ae="ينظّف وهو يتحرك", om="ينظّف وهو يتحرك", eg="بينضّف وهو بيتحرك", iq="ينظّف وهو يتحرك"),
       t(4.3, 6.0, "line", 300, sa="وتوجّهه بالريموت", ae="وتوجّهه بالريموت", om="وتوجّهه بالريموت", eg="وتوجّهه بالريموت", iq="وتوجّهه بالريموت"), *end(6)],
      dict(src=M + "coverr-neighborhood-party-8590-preview.mp3", at=21.0)),
    v(ROBOT, "reel", [
        s(C + "p3.mp4", 2.7, 2.4, gamma=1.25), s(C + "p3.mp4", 0.2, 2.2, zoom=[1.2, 1.25], focus=[.7, .5], gamma=1.25),
        s(T + "robot.mp4", 22.85, 1.8, crop=[169, 0, 551], speed=.6, light=1),
        s(T + "robot.mp4", 4.35, 2.0, crop=[205, 365, 515], speed=.55, light=1),
        s(C + "c5.mp4", 0.2, 3.6, speed=1.1, crop=[130, 40, 880]),
        s(C + "c5.mp4", 3.2, 2.2, speed=.85)],
      [t(0, 2.4, "hook", 860, sa="الشباك العالي|ما توصله؟", ae="الدريشة العالية|ما توصلها؟", om="الدريشة العالية|ما توصلها؟", eg="الشباك العالي|مش طايله؟", iq="الشباك العالي|ما توصله؟"),
       t(2.4, 4.6, "step", 300, sa="1. امسح الغبار أول", ae="1. امسح الغبار أول", om="1. امسح الغبار أول", eg="1. امسح التراب الأول", iq="1. امسح التراب أول"),
       t(4.6, 6.4, "step", 300, sa="2. رطّب القماش", ae="2. رطّب القماش", om="2. رطّب القماش", eg="2. بلّل القماش", iq="2. رطّب القماش"),
       t(6.4, 8.4, "step", 300, all="3. اربط حبل الأمان"),
       t(8.4, 12.0, "step", 300, sa="4. وخلّه يمشي لحاله", ae="4. وخلّه يمشي بروحه", om="4. وخلّه يمشي بروحه", eg="4. وسيبه يمشي لوحده", iq="4. وخلّيه يمشي وحده"),
       t(12.0, 14.2, "line", 300, sa="وأنت ارتاح", ae="وأنت ارتاح", om="وأنت ارتاح", eg="وانت ارتاح", iq="وأنت ارتاح")],
      dict(src=M + "coverr-15-sunshines-better--hhRzq6-preview.mp3", at=12.0)),
]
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
howto.update(sku="", card=False)     # no name in this one until the new name is chosen
videos.append(howto)
Path(__file__).with_name("videos.json").write_text(json.dumps(videos, ensure_ascii=False, indent=1) + "\n")
print(len(videos), "videos")
