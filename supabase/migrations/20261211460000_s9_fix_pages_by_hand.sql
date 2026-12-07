-- Session 9, part 2 (7 Dec 2026): the pages the shopper review still marks "fix" (all in Iraq; the hourly rewrites
-- had cleared the other stores before the AI pause), corrected by hand from the supplier's own data. No AI.
-- One page cannot be made honest from the data we have and is retired.
do $$
declare p record; c jsonb; t text; kw jsonb; l uuid;
  -- Replace every occurrence of `a` by `b` in the page text, keeping the SEO keywords as they are.
begin
  for p in
    select bl.listing_id, bl.sku, a.content
      from public.brain_listings bl
      join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
     where bl.store_code = 'iq' and bl.paused is null and a.owner_decision = 'approved' and jsonb_typeof(a.content) = 'object'
       and bl.sku in ('IQ050301KATG99', 'IQ050301MODS99', 'IQ050301TRAB99', 'IQ050403LAST99', 'IQ050502MADA99')
  loop
    c := p.content; kw := c #> '{seo,keywords}';
    if p.sku = 'IQ050301KATG99' then
      -- The photos show a white car with a black seat and base; no separate steering wheel or "other accessories".
      c := c || jsonb_build_object(
        'subtitle', 'سيارة كهربائية على شكل رائد فضاء، بيضاء بمقعد وقاعدة باللون الأسود',
        'in_box', jsonb_build_array('هيكل السيارة', 'العجلات', 'جهاز تحكم عن بعد', 'دليل الاستخدام'));
      t := c::text;
      t := replace(t, '{"label": "اللون", "value": "أسود"}', '{"label": "اللون", "value": "أبيض مع مقعد وقاعدة باللون الأسود"}');
      t := replace(t, 'ركّبي الهيكل والمقود والعجلات كما في دليل الاستخدام.', 'ركّبي العجلات والمقعد كما في دليل الاستخدام.');
      t := replace(t, 'بزر التشغيل والإيقاف الموجود على البطارية.', 'بزر التشغيل والإيقاف.');
      c := t::jsonb;
    elsif p.sku = 'IQ050301MODS99' then
      -- It is a three-wheeled ride-on motorbike, not a scooter (the supplier's own word is «دراجة»). The steadiness
      -- claims tied to its weight and wheels are gone; the wheels go on as the box's instructions say.
      c := c || jsonb_build_object(
        'title', 'دراجة كهربائية للأطفال بثلاث عجلات وإضاءة وموسيقى',
        'subtitle', 'للأطفال من سنتين إلى 4 سنوات، بثلاث عجلات وبطارية قابلة للشحن',
        'benefit_line', 'دراجة كهربائية بشكل الدراجة النارية، تعمل بضغطة زر واحدة وتمنح طفلكِ وقتًا ممتعًا في اللعب.',
        'description', E'هذه الدراجة الكهربائية مصممة لتمنح طفلكِ تجربة قيادة ممتعة. شكلها يشبه الدراجة النارية، وتعمل بضغطة زر واحدة، فتناسب الأطفال من سنتين إلى 4 سنوات.\n\nتضيء أنوارها الأمامية تلقائيًا عند التشغيل، وفيها نظام صوتي يشغّل الموسيقى أثناء القيادة. هيكلها من بلاستيك قوي، ولها 3 عجلات.',
        'bullets', jsonb_build_array(
          'شكل يشبه الدراجة النارية ويزيد حماس الطفل',
          'تعمل بضغطة زر واحدة، فيسهل على الطفل الصغير التحكم بها',
          'أضواء أمامية تضيء تلقائيًا عند التشغيل',
          'نظام صوتي مدمج يتيح للطفل الاستماع إلى الموسيقى أثناء القيادة',
          'مقعد مريح يسند ظهر الطفل طوال فترة اللعب'),
        'in_box', jsonb_build_array('هيكل الدراجة الأساسي', 'المقود', '3 عجلات للتركيب', 'شاحن كهربائي للبطارية'),
        'how_to_use', jsonb_build_array(
          'ركّبي المقود والعجلات الثلاث كما في التعليمات المرفقة.',
          'اشحني البطارية بالشاحن المرفق لمدة 6 ساعات حتى تمتلئ.',
          'اجعلي طفلكِ يجلس على المقعد، ثم اضغطي زر التشغيل ليبدأ السير وتضيء الأنوار.',
          'يُستخدم دائمًا تحت إشراف شخص بالغ، ويجب أن يكون أحد الوالدين بجانب الطفل مباشرة إذا كان عمره أقل من 3 سنوات.'),
        'faq', jsonb_build_array(
          jsonb_build_object('q', 'ما العمر المناسب لهذه الدراجة؟', 'a', 'تناسب الأطفال من سنتين إلى 4 سنوات. إذا كان عمر الطفل أقل من 3 سنوات فيجب أن يكون أحد الوالدين بجانبه ويشرف عليه مباشرة.'),
          jsonb_build_object('q', 'كيف يبدأ الطفل التشغيل؟', 'a', 'تعمل الدراجة بضغطة زر واحدة، وتضيء الأنوار الأمامية تلقائيًا عند التشغيل. هذا يسهّل الأمر على الطفل الصغير.'),
          jsonb_build_object('q', 'ما أبعاد الدراجة ووزنها؟', 'a', 'طولها الإجمالي 105 سم، وارتفاعها 59 سم من الأمام و50 سم من الخلف. ووزنها الإجمالي 13 كجم.'),
          jsonb_build_object('q', 'ما الألوان المتاحة؟', 'a', 'تتوفر الدراجة باللون الأحمر أو الأسود أو الأبيض.')));
      c := jsonb_set(c, '{seo,title}', to_jsonb('دراجة كهربائية للأطفال بإضاءة وموسيقى | يومياتي'::text));
      c := jsonb_set(c, '{seo,meta_description}', to_jsonb('دراجة كهربائية للأطفال من سنتين إلى 4 سنوات، بثلاث عجلات وإضاءة تلقائية ونظام صوتي وتشغيل بضغطة زر واحدة. اطلبيها الآن في العراق.'::text));
    elsif p.sku = 'IQ050301TRAB99' then
      -- Round, not oval (91 x 91 cm, and the photo). The adult-use claims are gone: no maximum load is confirmed.
      c := c || jsonb_build_object('title', 'ترامبولين قابل للطي مع مقبض توازن للأطفال',
        'benefit_line', 'ترامبولين دائري بمقبض توازن مبطّن، يوفّر قفزًا ممتعًا لطفلكِ داخل البيت.');
      t := c::text;
      t := replace(t, 'يناسب الأطفال من عمر 3 سنوات فما فوق. كما يمكن للكبار استخدامه.', 'يناسب الأطفال من عمر 3 سنوات فما فوق.');
      t := replace(t, 'وشكله بيضاوي.', 'وشكله دائري.');
      t := replace(t, '{"label": "الشكل", "value": "بيضاوي"}', '{"label": "الشكل", "value": "دائري"}');
      t := replace(t, 'يناسب الأطفال من عمر 3 سنوات فما فوق، ويمكن للكبار استخدامه أيضًا لنشاط رياضي خفيف. وعند الانتهاء،', 'يناسب الأطفال من عمر 3 سنوات فما فوق. وعند الانتهاء،');
      t := replace(t, 'يمنح طفلكِ مكانًا آمنًا ليفرغ طاقته', 'يمنح طفلكِ مكانًا ليفرغ طاقته');
      t := replace(t, 'لا تتركي طفلكِ دون مراقبة أثناء الاستخدام.', 'لا تتركي طفلكِ دون مراقبة أثناء الاستخدام، والتزمي بالحد الأقصى للوزن المكتوب على العبوة.');
      t := replace(t, 'ترامبولين قابل للطي بمقبض للأطفال والكبار | يومياتي', 'ترامبولين قابل للطي بمقبض توازن للأطفال | يومياتي');
      t := replace(t, 'ترامبولين بيست واي بيضاوي بمقبض', 'ترامبولين بيست واي دائري بمقبض');
      c := t::jsonb;
    elsif p.sku = 'IQ050403LAST99' then
      -- The supplier's text gives two open lengths (2 m and 3 m): none is stated. "Heavy work" has no confirmed load.
      -- The handle is part of the ladder, not a separate item. «كلكِ» carried the shopper's kasra on a sound word.
      c := c || jsonb_build_object('in_box', jsonb_build_array('سلم تلسكوبي واحد', 'حزام تخزين'));
      c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(x) from jsonb_array_elements(c->'specs') x where x->>'label' <> 'الطول عند الفتح'), '[]'::jsonb));
      t := c::text;
      t := replace(t, 'مناسب لأعمال المنزل والأعمال الشاقة.', 'مناسب لأعمال المنزل.');
      t := replace(t, 'يأتي مع حزام تخزين ومقبض حمل لنقله بسهولة', 'يأتي مع حزام تخزين، وله مقبض لحمله بسهولة');
      t := replace(t, 'ويأتي مع حزام تخزين ومقبض حمل ليسهل نقله وترتيبه.', 'ويأتي مع حزام تخزين، وله مقبض ليسهل نقله وترتيبه.');
      t := replace(t, 'ويثبت كل درجة بصوت «كلكِ» واضح', 'وتثبت كل درجة بصوت نقرة واضح');
      t := replace(t, 'تأكّدي من تثبيت كل درجة قبل الصعود.', 'تأكّدي من تثبيت كل درجة قبل الصعود، ولا تتجاوزي الحمولة المكتوبة على ملصق السلم.');
      t := replace(t, 'ينطوي إلى 68 سم مع حزام ومقبض حمل.', 'ينطوي إلى 68 سم مع حزام تخزين.');
      c := t::jsonb;
    elsif p.sku = 'IQ050502MADA99' then
      -- One pump (the supplier's name and text are singular). Only the specs a shopper needs.
      c := c || jsonb_build_object('in_box', jsonb_build_array('مضخة حليب واحدة MY-376'));
      c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(x) from jsonb_array_elements(c->'specs') x where x->>'label' not in ('الأبعاد', 'الجهد التشغيلي', 'قدرة التشغيل')), '[]'::jsonb));
      t := c::text;
      t := replace(t, 'مضخة حليب كهربائية خفيفة بشاشة رقمية وبطارية قابلة للشحن', 'مضخة حليب كهربائية واحدة، خفيفة، بشاشة رقمية وبطارية قابلة للشحن');
      c := t::jsonb;
    end if;
    if kw is not null then c := jsonb_set(c, '{seo,keywords}', kw); end if;
    if c is distinct from p.content then
      perform public.brain_revise_page_core('iq', p.listing_id, c);
      raise notice 's9 pages: corrected iq %', p.sku;
    end if;
  end loop;

  -- The pump's "2 for 850,000" saved 7.6%: under the 10% a deal must save. It comes off.
  update public.store_offers o set status = 'rejected', decided_via = 'claude', decided_at = now(),
         meta = coalesce(o.meta, '{}'::jsonb) || jsonb_build_object('refused', 'saves under 10%')
    from public.brain_listings bl
   where bl.store_code = 'iq' and bl.sku = 'IQ050502MADA99' and (o.store_code, o.listing_id) = ('iq', bl.listing_id)
     and o.kind = 'quantity' and o.quantity = 2 and o.status = 'approved' and o.price_minor = 85000000;

  -- Bumper cars: the photos show two cars and two remotes, the supplier's data names no quantity. Not honest to sell.
  select listing_id into l from public.brain_listings where store_code = 'iq' and sku = 'IQ050301RATA99' and coalesce(paused->>'kind', '') <> 'retired';
  if l is not null then
    perform public.brain_retire_listing('iq', array[l], 'Session 9: the photos show two cars and two remotes while the supplier''s data states no quantity; the page cannot say honestly what arrives.');
  end if;
end $$;
