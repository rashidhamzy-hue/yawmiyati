# Saudi market check against Noon SA (15 Dec 2026)

Read-only check made in Claude Duet. Noon Saudi pages were opened by address only in the cloud browser: no key was pressed, nothing on a shop page was clicked, no cart was opened and nothing was signed in. No commits, database writes or Taager actions. Amazon.sa was not used. Noon prices were read today and can change.

**Rule** (CLAUDE.md, owner 14 and 15 Dec 2026): a product fails if our lowest possible door price (Taager's minimum selling price + 28 SAR) is more than 1.15 x (cheapest identical Noon item + 28 SAR). If the only cheaper identical listing is Sourced Globally, the cheapest identical listing that ships from inside Saudi Arabia is used. Identical means the same brand and model, or for generic items the same moulding, parts, count and size judged from pictures; a different design, size, wattage, capacity or piece count is not identical. A set of two or more different main items has no identical listing. Verdicts were worked out without writing any Taager price into this file.

## 1. Market-check queue: the 10 Saudi items

For these, the queue's own rule was used: our door total now against 1.15 x (cheapest identical in-Saudi item + 28 SAR); every fail below also fails at the queue's "lowest door".

| Taager id | Our product | Verdict | Noon price (SAR) | Link |
|---|---|---|---|---|
| 21715 | Mini bladeless clip-on fan (pink) | fail: same moulding ships from inside Saudi (white) at 55.90; the pink one is only Sourced Globally (47.00). Still fails at the lowest door total | 55.90 | [Noon](https://www.noon.com/saudi-en/mini-bladeless-portable-clip-fan-360-adjustable-waist-clip-fan-usb-rechargeable-mini-fan-for-outdoor-activities-travel-commuting-and-daily-hands-free-cooling-white/Z15490C7C6E9A341561A3Z/p/?o=c6f716dc348ce13f) |
| 19891 | Solar motion sensor wall light (dual COB panels) | pass: queue listing is Sourced Globally (57.00); the same Roska light from inside Saudi is a marketplace seller at 141.22 (+6 SAR shipping) | 141.22 | [Noon](https://www.noon.com/saudi-en/roska-20w-solar-led-wall-light-outdoor-motion-sensor-security-lamp-with-dual-cob-panels-wide-beam-angle-waterproof-ip65-backyard-and-patio-lighting/Z71A9BC2633AA1F03401AZ/p/?o=bd44e38ada58084a) |
| 9901 | Electric vegetable slicer 200W 5 in 1 (Sonifer) | pass: queue listing is Sourced Globally (176.00); the only in-Saudi Sonifer listing is a marketplace seller at 383.50 | 383.50 | [Noon](https://www.noon.com/saudi-en/multifunctional-electric-salad-maker-200w-vegetable-slicer-shredder-with-5-cutting-discs/ZD1E7B48AD7541BDC2311Z/p/?o=e8a0ec05b08d38ae) |
| 19120 | Black hair dye foam shampoo 500ml (Bright Face) | pass: every identical listing is Sourced Globally (from 39.00); none ships from inside Saudi | 39.00 (Sourced Globally) | [Noon](https://www.noon.com/saudi-en/bright-face-bubble-mousse-hair-dye-black-shampoo-plant-based-formula-500ml/Z4DA481F9E937682681A0Z/p/?o=b0636317503ac75e) |
| 22433 | Hot dish plate gripper (silicone, teal) | pass: the single gripper is only Sourced Globally (from 38.00). Risk: a 2-pack of the same clip ships from inside Saudi at 24.00 (not identical: 2 pieces) | 38.00 (Sourced Globally) | [Noon](https://www.noon.com/saudi-en/anti-scald-bowl-holder-clip-multi-purpose-silicone-hot-bowl-dish-plate-gripper-clip-for-kitchen-blue/Z952112617E31DC23A757Z/p/?o=d3edf489b0f7856c) |
| 21659 | Silicone door handle bumper with suction cup | not identical: the queue listing is a 3-pack and Sourced Globally (47.00); no in-Saudi listing of this moulding | 47.00 (3-pack, Sourced Globally) | [Noon](https://www.noon.com/saudi-en/silicone-door-handle-cover-easy-installation-with-suction-cup-protects-doors-and-walls/ZFAEA56640D75CD326960Z/p/?o=b0557355ccf42e5d) |
| 21453 | Laundry soap box with foam rollers | fail: same moulding, single box, express at 46.66 (queue listing is a 2-pack at 49.99, also express). Still fails at the lowest door total | 46.66 | [Noon](https://www.noon.com/saudi-en/multifunctional-soap-dispenser-with-quick-foam-and-drain-holes-ideal-for-keeping-bathroom-countertops-organized/Z05C6261491CB2E6483A2Z/p/?o=z05c6261491cb2e6483a2z-1) |
| 20655 | Automatic protein shaker 380ml | pass: same moulding only Sourced Globally (65.00), and its body is pink-tinted while ours is clear | 65.00 (Sourced Globally) | [Noon](https://www.noon.com/saudi-en/380ml-electric-protein-shaker-bottle-portable-mixer-cup-battery-powered-coffee-shaker-cups-supplement-mixer-for-protein-shakes-gym-pre-workout/Z6457911E0D9847ECB8BCZ/p/?o=fc3a5e997524054b) |
| 21567 | Foldable 3 tier clothes drying rack with wheels | fail: same design, express (not Sourced Globally) at 92.00; Noon lists 170 cm, our size is not stated. Still fails at the lowest door total | 92.00 | [Noon](https://www.noon.com/saudi-en/foldable-3-tier-clothes-drying-rack-for-laundry-rolling/ZB6F9F4F26EF1403BFA3CZ/p/?o=zb6f9f4f26ef1403bfa3cz-1) |
| 19811 | DENX cordless steam iron 2200W | fail (low confidence): matches DENX DX3012, express at 112.30 (DX3014 on Noon is a garment steamer); colours differ (ours plum, Noon navy). Still fails at the lowest door total | 112.30 | [Noon](https://www.noon.com/saudi-en/electric-iron-2-in-1-corded-cordless-steam-iron-with-ceramic-soleplate-330ml-water-tank-detachable-charging-base/Z95A92E69F54CFE6280D6Z/p/?o=c41f07942e28e38f) |

## 2. Saudi candidates for the next waves

`scripts/session-pick.sql` run read-only for Saudi with the limit set to 300 (repo main at 193321f, database read 15 Dec 2026). 51 were dropped under CLAUDE.md's never-sold rules (41 from their names, 10 more found while checking); 249 were checked on Noon.

- **Fail (dearer than market):** 52
- **Pass, identical in-Saudi item checked:** 30
- **Pass, identical item only Sourced Globally:** 6
- **Pass, no identical item on Noon:** 161
- **Dropped by CLAUDE.md rules:** 51

### 2a. Checked on Noon (249)

| Taager id | Our product | Verdict | Noon price (SAR) | Link |
|---|---|---|---|---|
| 18187 | 24V electric go kart for kids (F1 2030 style, flag, rear wing) | pass: no identical item on Noon | - | - |
| 22678 | round BBQ table with built-in charcoal grill, folding wire legs, cover tray (Smart Kitchen SM-24530, green) | pass: no identical item on Noon | - | - |
| 21083 | 5-channel 360 dash cam 1080p, 3.18in screen (side lenses + bottom cabin lens + rear cam) | pass (identical listing is a marketplace seller; ships-from not confirmed) | 277.01 | [Noon](https://www.noon.com/saudi-en/5-channel-360-dash-camera-1080p-full-hd-with-night-vision-and-loop-recording/ZB5D81695DE105BC7AE3BZ/p/?o=fbf42440ed5098cf) |
| 23113 | bundle: 4-channel 1080p WiFi dash cam + 3-in-1 cordless handheld vacuum | pass: no identical item on Noon | - | - |
| 14485 | Yesido Stereo Pro 9in wireless CarPlay/Android Auto dash screen with front+rear cameras | pass: no identical item on Noon | - | - |
| 21902 | Toby's X6 6000mAh jump starter with air compressor (2-in-1) | pass (identical listing is a marketplace seller; ships-from not confirmed) | 409.70 | [Noon](https://www.noon.com/saudi-en/toby-s-x6-jump-starter-with-compressor-for-cars-6000mah-and-22-2wh-power-bank-for-electronic-devices/Z70F15F37846159F5E86AZ/p/?o=e621b9fc8ced6eab) |
| 21758 | 2-piece offer: CYBER wall-mounted 3-in-1 fan/heater/dryer 2000W with snowflake print | pass: no identical item on Noon | - | - |
| 22759 | Automatic Pop-Up Camping Tent (210x260x160 cm, front awning) | pass: no identical item on Noon | - | - |
| 16060 | Multi-Lens Car Camera (4-lens 1080P dash cam) | pass: no identical item on Noon | - | - |
| 15793 | HONTON car jump starter power bank with display and LED | pass: no identical item on Noon | - | - |
| 19893 | DLC portable desert air cooler 30L 120W | pass: no identical item on Noon | - | - |
| 21549 | 4-channel 1080p WiFi dash cam, bar body with silver centre sleeve + rear cam (Black Box) | pass: no identical item on Noon | - | - |
| 18843 | DENX DX130 300W car power inverter with display, 2 sockets, 4 USB | pass (identical listing is a marketplace seller; ships-from not confirmed) | 611.00 | [Noon](https://www.noon.com/saudi-en/denx-dx130-high-performance-300w-power-inverter-with-dual-usb-and-universal-sockets-for-cars-and-outdoor-use/Z5B6FD6D43AB49CA53B88Z/p/?o=acea707820f64a4d) |
| 20563 | cordless 520V foam pressure washer gun kit (1 battery, hose, foam bottle) + free car air freshener spray | fail | 58.00 | [Noon](https://www.noon.com/saudi-en/520vf-cordless-electric-high-pressure-washer-multicolor-9meter/ZD41DEFEAB27E705B5CADZ/p/?o=zd41defeab27e705b5cadz-1) |
| 16432 | solar remote-control parking lock (yellow arch with NO PARKING plate, round black base) | pass: no identical item on Noon | - | - |
| 16062 | smart automatic car cover with remote (black cylinder with silver end rings, silver cover) | pass: no identical item on Noon | - | - |
| 13491 | alloy off-road RC rock crawler with WiFi camera (black, orange rims, CAM decal) | pass (identical listing is a marketplace seller; ships-from not confirmed) | 347.50 | [Noon](https://www.noon.com/saudi-en/rc-car-with-camera-alloy-high-speed-off-road-climbing-wifi-recording-boys-toy/Z7C8103AB50CCE8021A5DZ/p/?o=f7b7d435d7f4cf3c) |
| 8406 | ventilated car seat cushion with fan, 12V (black, perforated mesh centre) - listed as car seat cooler | pass: no identical item on Noon | - | - |
| 21835 | 2-pack wall-mounted PTC heater/fan MD-WMH-01 (white, 4 front buttons, gold-framed display, remote) | pass: no identical item on Noon | - | - |
| 17109 | 10-pack telescopic microfiber duster, grey bendable head, steel pole up to 280cm | pass: no identical item on Noon | - | - |
| 20883 | DLC 20L electric car cooler and warmer DLC-CW5020 (grey body, orange handle) | pass: no identical item on Noon | - | - |
| 11085 | DLC portable desert air cooler 20L with casters (white top, grey ribbed base) | pass | 399.00 | [Noon](https://www.noon.com/saudi-en/desert-air-cooler-20-l-80-w-3-speeds-with-ice-packs-and-casters-dlc-36453-white-x-gray/N70357831V/p/?o=fab47f19d51d9dde) |
| 10732 | 7.5L 12V car fridge cooler/warmer (blue body, grey lid with 3 cup holders) | pass | 329.54 | [Noon](https://www.noon.com/saudi-en/portable-car-fridge-12v-dc-mini-fridge-7-5-litre-portable-cool-box-compact-car-freezer-cool-blue-ideal-for-travel-camping-and-road-trips-keeps-skincare-products-fruit-drinks-and-food-fresh-dual-function-cooling-and-heating/Z1FC1F91E8A19CA6AA03BZ/p/?o=b42d9c3a79aa08be) |
| 7922 | 4-inch (100mm) mixed-flow inline duct/exhaust fan, white plastic, junction box on top (2-in-1 fan/extractor) | pass | 149.00 | [Noon](https://www.noon.com/saudi-en/4-inch-silent-inline-duct-fan-for-kitchens-and-bathrooms-with-220m3-h-airflow-compact-and-energy-efficient-design-perfect-for-ventilation-and-home-air-renewal/Z544B21D25E90E192B7E5Z/p/?o=efcdb575e2e6e93e) |
| 20587 | DLC 20L electric car cooler and warmer DLC-CW5020 (grey body, orange handle) | pass: no identical item on Noon | - | - |
| 22745 | bundle: DENX mini projector (white HY300-style, rotating stand) + 22,000mAh power bank | pass: no identical item on Noon | - | - |
| 16326 | Bundle: Silver Crest SC-1589 blender with grinder + 3L meat grinder + Denx 4L desert air cooler | pass: no identical item on Noon | - | - |
| 15555 | Solar charging station kit (panels, battery box, 3 bulbs) | pass: no identical item on Noon | - | - |
| 12704 | Smart Robot Car with Remote Control | fail | 108.00 | [Noon](https://www.noon.com/saudi-en/robot-dog-rc-stunt-car-toys-gesture-sensing-remote-control-racing-car-toy-with-mecanum-wheels-led-eyes-3-sound-effects-premium-shock-resistant-material-multiple-stunt-moves-ages-4-18-birthday-gift-for-kids-boys-girls/ZA812C5C1C787E5392050Z/p/?o=c38dc58a1e5d7ebf) |
| 22901 | Bundle: TAG electric vegetable slicer 5 blades 200W + robot vacuum gift | pass: no identical item on Noon | - | - |
| 17108 | 9-pack telescopic microfiber duster, grey bendable head, steel pole up to 280cm | pass: no identical item on Noon | - | - |
| 17071 | 8-pack 22-inch silicone wiper blades | pass: no identical item on Noon | - | - |
| 22673 | 300W car inverter 12V to 220V, 4 USB, 2 AC | pass: no identical item on Noon | - | - |
| 18474 | 3-pack foundation stick with eraser/brush | pass: no identical item on Noon | - | - |
| 20858 | 3-inch duct fan 2-in-1 | pass: no identical item on Noon | - | - |
| 21834 | Wall heater and dryer 3-in-1 with remote (2-year warranty) | pass: no identical item on Noon | - | - |
| 22985 | Bundle: 3-lens 1080P dash cam (Black Box) + 3-in-1 cordless handheld vacuum | pass: no identical item on Noon | - | - |
| 21778 | Solar LED floodlight with panel (2-year warranty) | pass: no identical item on Noon | - | - |
| 21630 | 4-pack 8-in-1 sink wrench | pass: no identical item on Noon | - | - |
| 19809 | Bundle: 4-lens 1080P dash cam (heat resistant to 70C, night vision) + Turtle Wax Odor-X car spray gift | pass: no identical item on Noon | - | - |
| 23026 | 2-pack retro LED camping lantern, rechargeable, dimmer knob (black) | pass: no identical item on Noon | - | - |
| 22580 | Bundle: 2500W pressurized steam cleaner (white/black, handheld gun) + 20 microfiber cloths gift | pass: no identical item on Noon | - | - |
| 22579 | Bundle: 2500W pressurized steam cleaner + 4m heat-resistant kitchen sticker gift | pass: no identical item on Noon | - | - |
| 22532 | Bundle: wall-mounted fan/heater/clothes dryer 3-in-1 + AC dust cover gift | pass: no identical item on Noon | - | - |
| 22089 | Bundle: wall-mounted fan/heater/clothes dryer 3-in-1 with remote (white, 4 knobs, side display) + free gift | pass: no identical item on Noon | - | - |
| 18726 | Bundle: Denx high-pressure steam cleaner (yellow box type with clear tank and hose gun) + gift | pass: no identical item on Noon | - | - |
| 17106 | 7-pack telescopic microfiber duster, grey bendable head, steel pole up to 280cm | pass: no identical item on Noon | - | - |
| 21952 | Bed sheet corner fasteners, 4 grey corner clips + 4 straps | pass: no identical item on Noon | - | - |
| 20320 | 187-piece tool kit in black/aluminium case (BOSS Neo Power) + free 8-in-1 sink wrench | pass | 299.00 | [Noon](https://www.noon.com/saudi-en/187-piece-professional-tool-set-with-aluminum-box-multicolour/N40896513A/p/?o=e7aaecb751f8ef5e) |
| 15166 | DLC CurlPro 4000 cordless automatic hair curler (black/rose-gold, LED display, 4000mAh) | pass: no identical item on Noon | - | - |
| 17145 | Flexible RGB LED scrolling sign for car rear window, app + remote control, USB | fail | 99.00 | [Noon](https://www.noon.com/saudi-en/programmable-led-scrolling-sign-16x64-flexible-led-matrix-panel-bluetooth-app-remote-control-custom-text-animation-display-for-car-store-hotel-party/ZCD7E408B58F399D988EEZ/p/?o=e5385ce80dff6d1f) |
| 17797 | PowerFit 11-pc resistance tube set: 5 tubes, handles, ankle straps, door anchor, carry bag | fail | 29.95 | [Noon](https://www.noon.com/saudi-en/11-piece-fitness-resistance-bands-set-42inch-42inch/N20162908A/p/?o=a134d91aca572c3b) |
| 21305 | Home glute/leg trainer: padded ankle cuff + yellow resistance tube + flap pouch, buy 1 get 1 | pass: no identical item on Noon | - | - |
| 19845 | 6L 12V car cooler/warmer box, white body, dark lid with 4 cup holders | fail | 128.64 | [Noon](https://www.noon.com/saudi-en/ruay-6l-portable-car-mini-fridge-cooler-and-warmer-12v-dc-compact-travel-refrigerator-for-car-camping-and-outdoor-trips-model-r0158/Z7260A1D0D10697A334E0Z/p/?o=bfdb9f321d1fc6cc) |
| 21488 | Car front windshield sunshade, 2 dark panels with suction cups and storage pouches (offer of 2) | pass: no identical item on Noon | - | - |
| 21188 | Kemei body groomer with charging base, offer of 2 units | pass: no identical item on Noon | - | - |
| 21035 | 4L mini fridge cooler/warmer 12V/220V, white with blue interior, grey door handle | pass: no identical item on Noon | - | - |
| 17975 | Full-leg air compression massager (foot, calf, thigh wraps, knee heat), grey, + free gift | fail | 239.01 | [Noon](https://www.noon.com/saudi-en/air-compression-leg-massager-with-heat-and-vibration-6-massage-modes-3-intensities-adjustable-foot-calf-and-thigh-wraps-lcd-controller-and-20-minute-auto-shut-off-for-home-and-office/Z69721C8F2C7C84FF4ADEZ/p/?o=e8b2ddb5bbae1a2e) |
| 14192 | Portable folding travel stroller (grey seat, canopy, 4 wheels, folds into bag) | fail | 119.00 | [Noon](https://www.noon.com/saudi-en/baby-stroller-two-way-lightweight-strollers-easy-fold-push-chair-with-four-wheels/ZED1904DF76EA230138B7Z/p/?o=zed1904df76ea230138b7z-1) |
| 13730 | Kids electric drift car M20 (mouse-ear handlebar, LED lights, seat belt), blue | pass | 253.92 | [Noon](https://www.noon.com/saudi-en/kids-electric-ride-on-car-with-led-lights-safety-belt-comfortable-wide-seat-and-stable-wheel-base-electric-ride-on-toy-for-toddlers-and-young-children-white/ZD907BC3C35B36B036CF8Z/p/?o=d9ba80bba168d0fb) |
| 22907 | Bundle: white wall-mounted PTC heater/dryer (2-yr warranty) + free gift (heater+robot vacuum gift) | pass: no identical item on Noon | - | - |
| 22906 | Bundle: white wall-mounted PTC heater/dryer (2-yr warranty) + free gift (heater+portable mosquito zapper gift) | pass: no identical item on Noon | - | - |
| 22904 | Bundle: white wall-mounted PTC heater/dryer (2-yr warranty) + free gift (heater+portable electric coffee mug gift) | pass: no identical item on Noon | - | - |
| 17175 | Trip charger Pro 60000mAh power bank 65W with LED lamp and strap | pass: no identical item on Noon | - | - |
| 9126 | Portable emergency car jump starter / power bank kit | pass | 137.41 | [Noon](https://www.noon.com/saudi-en/tm29b-car-jump-starter-full-kit-portable-12v-power-bank-with-jumper-cables-28000mah-water-resistant/Z8FFB1F0C6B4D02C655CCZ/p/?o=d074eedfc29627ed) |
| 15995 | Car/home massage seat cushion, 5 motors, 8 programs, heat, remote | pass: no identical item on Noon | - | - |
| 10581 | DLC 6L portable desert air cooler with ice packs and wheels | pass | 184.07 | [Noon](https://www.noon.com/saudi-en/portable-desert-air-cooler-6-liter-50-watt-energy-saving-with-2-packs-of-ice-dlc-36449-white/N70357833V/p/?o=b4ba2ca93714b99e) |
| 16986 | Car electric kettle 800ml 12V stainless steel | pass (identical listing is a marketplace seller; ships-from not confirmed) | 261.61 | [Noon](https://www.noon.com/saudi-en/car-electric-kettle-12v-24v-800ml-travel-and-trips-stainless-steel-digital-display-and-temperature-control/Z588F74034F83650DF41FZ/p/?o=a9d758c170d0033d) |
| 17105 | 6-pack telescopic microfiber duster, grey bendable head, steel pole up to 280cm | pass: no identical item on Noon | - | - |
| 16162 | Toby X6 6000mAh car battery jump starter (photo and text include a tyre inflator) | pass: no identical item on Noon | - | - |
| 19667 | Cordless 48V car pressure washer gun with foam pot, hose and filter | pass: no identical item on Noon | - | - |
| 20270 | 4-lens 1080P dash cam with 2-inch IPS screen (front, left/right, inside + rear cam) | fail | 117.60 | [Noon](https://www.noon.com/saudi-en/hd-dash-cam-with-1080p-resolution-comes-with-an-led-display-5-08cm-push-button-control-night-vision-5v-car-plug-power-a-150mah-rechargeable-lithium-polymer-battery-for-front-left-right-and-rear-driver-s-side-recording-and-it-is-1pc-with-4-channels/ZBCB1BEE704BD3A5C3B5BZ/p/?o=beb306f07a9c72fd) |
| 10831 | Retractable roller sunshade for front windshield (pull-down from visor line, dark) | fail | 106.80 | [Noon](https://www.noon.com/saudi-en/car-windshield-sunshade-retractable-pull-out-hidden-sun-visor-no-storage-needed-pull-go-uv-ray-heat-blocker-universal-fit-car-interior-accessories/ZFADB9FCE5CF71B17E2BFZ/p/?o=c8bfb6a4de7debab) |
| 19075 | JD MAX 6-inch inline duct exhaust fan (white mixed-flow, terminal box on top) | pass: no identical item on Noon | - | - |
| 23120 | Bundle: round wooden BBQ/fire-pit table on hairpin legs + LM RGB soundbar speaker | pass: no identical item on Noon | - | - |
| 23085 | Solar camping lamp with built-in 10m string light, remote, power bank (hexagon lamp, yellow handle) | fail | 46.45 | [Noon](https://www.noon.com/saudi-en/remote-control-10-meter-string-lights-outdoor-portable-solar-charging-camping-lantern-camping-lamp-rechargeable-multi-functional/ZDAC39248FAB9FD987CD2Z/p/?o=d773bd61420bb69f) |
| 23078 | WANTOK telescopic tree pruner: pole with curved saw + top lopper | pass: no identical item on Noon | - | - |
| 22610 | 2-in-1 rechargeable pet nail clipper + grinder, white, digital battery display, LED | fail (identical listing is a marketplace seller; ships-from not confirmed) | 95.57 | [Noon](https://www.noon.com/saudi-en/2-in-1-pet-nail-clipper-and-grinder-led-light-with-digital-battery-display-usb-type-c-rechargeable-white-for-dogs-and-cats/Z171EDEC8B9289BB71F21Z/p/?o=ba397d39033a707d) |
| 22324 | Remote-control parking lock: yellow No Parking arch, black sculpted dome, 2 remotes, 4 batteries | fail | 195.98 | [Noon](https://www.noon.com/saudi-en/remote-parking-space-lock-with-collision-alarm-automatic-parking-barrier-with-2-remote-controls-30-meter-and-key-prevents-others-from-occupying-parking-spaces-remote-parking-space-lock-driveway-guard-for-home-office/Z401D492349CD5DFD4E16Z/p/?o=z401d492349cd5dfd4e16z-1) |
| 22057 | SHEGLAM women electric razor (wet/dry, trimmer head + dual round foil) | pass: no identical item on Noon | - | - |
| 22010 | White long-pile faux sheepskin fur car seat cover (front seat, one piece shown) | pass | 145.99 | [Noon](https://www.noon.com/saudi-en/1-piece-sheepskin-fur-car-seat-covers-universal-size-long-wool-car-seat-cushion-for-adult-man-and-women/Z317077A63E8A5F9EA196Z/p/?o=z317077a63e8a5f9ea196z-1) |
| 21925 | Inflatable green tank pool float with water squirt gun (one person) | pass: identical item only Sourced Globally, no in-Saudi listing | 114.00 (Sourced Globally) | - |
| 21586 | Offer of 4 blue 2-in-1 car paint spray (S logo, removes scratches) 500g each + cloth | pass: no identical item on Noon | - | - |
| 21404 | 5L giant floor humidifier/diffuser, slim white vase shape with long neck, 3 speeds, 280ml/h, 28W | pass: no identical item on Noon | - | - |
| 21150 | Smart posture trainer: black open silicone neck ring with hanging oval vibration pod, USB | pass: no identical item on Noon | - | - |
| 21091 | Porodo wearable waist fan / air cooler with power bank (orange, belt clip, lanyard, 5 speeds, light) | fail | 129.00 | [Noon](https://www.noon.com/saudi-en/10000mah-portable-waist-fan-clip-on-wearable-belt-personal-fan-rechargeable-battery-operated-with-5-speeds-flashlight-neck-hands-free-40h-cooling-for-outdoor-camping-travel-power-bank/ZBB764460EC8CC2550B97Z/p/?o=fb6a5ea5d18c28ab) |
| 21061 | Cordless 48V battery fan, black 3-blade with metal guard, 2 batteries + charger | fail | 94.64 | [Noon](https://www.noon.com/saudi-en/2-lithium-batteries-48v-portable-rechargeable-lithium-battery-electric-fan-frame-and-grill-full-metal-and-blades-alumunum-cordless-high-power-camping-fan-with-strong-airflow-quiet-operation-long-battery-life-portable-cooling-fan-strong-wind-for-home-/Z24ECA3ED3D1FDE5B5CFFZ/p/?o=f64d1d3346512d4d) |
| 20879 | Bundle: MOOGMAX cordless tyre air pump/power bank/light + 3-in-1 handheld vacuum-blower | pass: no identical item on Noon | - | - |
| 20872 | DENX rechargeable 12-inch mist fan on 10L water tank bucket, remote, 2-year warranty | pass: no identical item on Noon | - | - |
| 20258 | ADMOS small round fabric Bluetooth speaker with orange loop handle, 5W, waterproof, TF card | pass: no identical item on Noon | - | - |
| 19872 | 4000W 220V 18A thyristor voltage regulator, black box with red digital voltmeter, socket and dial (DLC-4000W) | pass: no identical item on Noon | - | - |
| 19779 | DENX solar LED floodlight with tripod stand and separate solar panel (photo/shop lighting) | pass: no identical item on Noon | - | - |
| 19641 | Front-opening hard-shell carry-on suitcase 20in with cup holder, tablet pocket and hooks | pass: no identical item on Noon | - | - |
| 19406 | Smart projector with touch screen (white body on U-shaped stand, WiFi/Bluetooth, apps) | pass: no identical item on Noon | - | - |
| 19300 | Handheld digital microscope with 3-inch screen, 500x, 8 LEDs | pass: identical item only Sourced Globally, no in-Saudi listing | 140.00 (Sourced Globally) | - |
| 19001 | Lattafa Mallow Madness (Give Me Gourmand) EDP 75ml | fail | 75.00 | [Noon](https://www.noon.com/saudi-en/lattafa-give-me-gourmand-mallow-madness-75-ml/Z77D9A2F135AC21F43B3FZ/p/?o=e596987d389ce6cd) |
| 18952 | TORIMA smart dashboard car screen (CarPlay-style, wide display, 4K front camera, rear camera, lighter-socket power) | pass: no identical item on Noon | - | - |
| 18946 | Folding air walker glider trainer for home | fail | 349.00 | [Noon](https://www.noon.com/saudi-en/airl-walker-flying-glider-exercise-machine-140-x-74-x-13cm/N50656671A/p/?o=b7ad295702938a6d) |
| 18945 | 300W car power inverter 12V to 220V, slim tower with blue digital display, 2 AC + USB/Type-C | pass: no identical item on Noon | - | - |
| 18812 | Portable A4 thermal Bluetooth printer with gift (50 sheets thermal paper + 3-in-1 selfie stick) | fail | 186.00 | [Noon](https://www.noon.com/saudi-en/m8-portable-thermal-printer-a4-inkless-mobile-printer-203dpi-bluetooth-thermal-printer-for-ios-android-phones-black/ZCCADD9B4EA0B711738EFZ/p/?o=ca7d3ec1e87b9d0d) |
| 18372 | Rechargeable waterproof LED camping/emergency lantern (beige cylinder with clear body, folding handle, Type-C, 5 levels) | pass: no identical item on Noon | - | - |
| 16264 | DENX DX2595 cordless high-pressure car washer gun 180W (with case, foam bottle, hose) | pass | 169.00 | [Noon](https://www.noon.com/saudi-en/high-pressure-washer-21v-car-washing-machine-cordless-portable-electric-water-high-pressure-washer-gun-used-for-floor-cleaning-of-car-washes-and-garden-watering-180w/ZB7EA0B82AD30E61248A9Z/p/?o=b7f25ebb9518e2bd) |
| 15374 | Portable 3-in-1 air cooler 8L (cooler, fan, humidifier) with remote and wheels, 2-year warranty | pass: no identical item on Noon | - | - |
| 15304 | DENX rechargeable travel air-circulator fan with remote, adjustable height (desk/standing) | fail | 132.76 | [Noon](https://www.noon.com/saudi-en/floor-circulating-fan-dx2607/Z48524FE5B658D6E73EAFZ/p/?o=z48524fe5b658d6e73eafz-1) |
| 13582 | Kids projector night light with Bluetooth speaker, white noise, tank/robot body (RUN FAST) | pass: no identical item on Noon | - | - |
| 13493 | Car bukhoor incense burner with full Quran speaker (SQ-600) | fail | 77.90 | [Noon](https://www.noon.com/saudi-en/bukhoor-device-for-car-with-full-holy-qur-an/Z3FF05C5AF2C48F5A91E8Z/p/?o=cddfd5b6b0bfab8e) |
| 13422 | DENX smart car air freshener / mist diffuser with RGB light ring, rechargeable | pass: no identical item on Noon | - | - |
| 10888 | Portable dual-fan mist air cooler with LED lights, USB rechargeable, 3 speeds | fail | 49.95 | [Noon](https://www.noon.com/saudi-en/portable-double-ended-spray-fan-with-remote-control-power-by-usb-type-c-mist-cooling-tower-fan-with-90-rotation-mini-desktop-air-circulator-280-ml-water-tank-3-air-speeds-3-cooling-mist-90-left-and-right-rotation-7-led-mobile-air-conditioner-for-room/Z116B1F7D43AF5CB2C493Z/p/?o=d5ede780c0b4647d) |
| 5305 | Car wash foam gun sprayer (hose-end foam blaster with bottle) | pass: no identical item on Noon | - | - |
| 23130 | Hair dye shampoo dark brown 500ml, offer of 3 bottles (GO COVERING / Bubble Mousse 3) | pass: no identical item on Noon | - | - |
| 4927 | Mirror dash cam, single front camera, 4.3 inch screen, plugs into cigarette lighter | pass: no identical item on Noon | - | - |
| 20877 | 6L 12V car cooler and warmer mini fridge with cup-holder lid and shoulder strap | fail | 128.64 | [Noon](https://www.noon.com/saudi-en/ruay-6l-portable-car-mini-fridge-cooler-and-warmer-12v-dc-compact-travel-refrigerator-for-car-camping-and-outdoor-trips-model-r0158/Z7260A1D0D10697A334E0Z/p/?o=bfdb9f321d1fc6cc) |
| 18599 | Foldable vertical stair climber / stepper exercise machine (white frame) | pass | 429.92 | [Noon](https://www.noon.com/saudi-en/indoor-multi-function-stair-climbing-machine-foldable-stepper-exercise-equipment-with-lcd-monitor-full-body-cardio-workout-trainer-home-gym-fitness-machine-for-weight-loss-leg-glute-training-114-56-17cm/ZEDA5E6ACB426CEC6EA0FZ/p/?o=zeda5e6acb426cec6ea0fz-1) |
| 18379 | DENX DX3635 portable solar power system (power unit + two solar panels) | pass | 405.00 | [Noon](https://www.noon.com/saudi-en/denx-dx3635-portable-solar-power-station-7000mah-battery-220v-output-100w-usb-ports-for-camping-emergency-power/Z5A8322394B7B22EE440AZ/p/?o=a7b3dd9a7a421e8f) |
| 18290 | TOTAL manual pressure sprayer (sold as 6L; bottle label reads 8.0L) for garden and cleaning | pass | 199.85 | [Noon](https://www.noon.com/saudi-en/total-pressure-sprayer-thspp30502/Z2733FB650D23C4D0ED5FZ/p/?o=fde70f2a562a6c4c) |
| 21857 | Offer: XLS06 smart robot vacuum + DENX 10L drum vacuum as free gift | pass: no identical item on Noon | - | - |
| 21550 | Care & travel set: portable mini washer/sterilizer + ionic hair straightening brush | pass: no identical item on Noon | - | - |
| 21320 | Offer: 4-lens dash cam + 3-in-1 cordless handheld vacuum (gift) + small car bin | pass: no identical item on Noon | - | - |
| 21283 | DENX car care bundle: 30 m expandable hose + 48V cordless air blower | pass: no identical item on Noon | - | - |
| 21100 | Offer: DENX power bank (30,000 mAh / 22.5W) + car dual cup holder | pass: no identical item on Noon | - | - |
| 21070 | Offer: portable evaporative air cooler + portable power station (no wall power) | pass: no identical item on Noon | - | - |
| 21064 | Outdoor cooling offer: 20 m 20-nozzle mist kit + 5-blade 3-speed stand fan | pass: no identical item on Noon | - | - |
| 21049 | Offer: 20 L smart water tank + Stof evaporative air cooler + 30 m mist kit | pass: no identical item on Noon | - | - |
| 21026 | Offer: 12 L evaporative air cooler + 30 m expandable hose | pass: no identical item on Noon | - | - |
| 21025 | Offer: 12 L evaporative air cooler + 30 m 30-nozzle mist kit | pass: no identical item on Noon | - | - |
| 20853 | Offer: Stof 20 L evaporative air cooler + 7500 mAh lithium outdoor power unit | pass: no identical item on Noon | - | - |
| 20556 | Offer of 4: Indian 108-herb hair oil for growth and thickness | pass: no identical item on Noon | - | - |
| 20356 | Cordless 520V foam pressure washer gun, 2 batteries, case + microfiber towel gift | fail | 75.95 | [Noon](https://www.noon.com/saudi-en/wakeel-ab-520v-cordless-pressure-washer-gun-with-2-rechargeable-batteries-9m-water-hose-and-foam-bottle-portable-car-washer/Z7705AD83D743532981F4Z/p/?o=e9a6f7f928cf91de) |
| 20175 | DENX 4L portable mini fridge, cooling & warming, car & home | pass: no identical item on Noon | - | - |
| 20107 | DLC 4L 80W portable evaporative air cooler (ice cooling) + unspecified free gift | pass | 219.00 | [Noon](https://www.noon.com/saudi-en/desert-portable-air-cooler-4l-80w-dlc-36325/ZCB338B30C68F2CB26057Z/p/?o=b0aa928ab710aede) |
| 20106 | Offer: 3-head USB car fan + HD Vision driving glasses (gift) + car air freshener spray (gift) | pass: identical item only Sourced Globally, no in-Saudi listing | 99.00 (Sourced Globally) | - |
| 19992 | Folding sun umbrella with built-in fan and mist spray (black outside, cyan inside) | fail | 129.99 | [Noon](https://www.noon.com/saudi-en/3-in-1-mini-cooling-umbrella-with-built-in-fan-mist-spray-upf50-sun-protection-windproof-portable-folding-umbrella-for-outdoor-beach-walking/Z04EC2296677182CC346EZ/p/?o=z04ec2296677182cc346ez-1) |
| 19928 | 3-in-1 electric baby swing/bassinet with Bluetooth app, remote, mosquito net, USB power | pass: no identical item on Noon | - | - |
| 19410 | Offer: Denix electric double cooker 2-in-1 + mandoline vegetable slicer | pass: no identical item on Noon | - | - |
| 19203 | Wall-mounted waterproof shower phone box with built-in Bluetooth speaker (white, retro TV shape) | pass: no identical item on Noon | - | - |
| 18940 | Bathtub bubble massage mat (jacuzzi maker) with air pump, pillow and remote | pass: no identical item on Noon | - | - |
| 18927 | Portable wireless car screen (CarPlay/Android Auto mirroring, GPS, backup camera per description) | pass: no identical item on Noon | - | - |
| 18833 | Winning Star slow juicer 300 ml (beige/grey) | pass | 249.00 | [Noon](https://www.noon.com/saudi-en/wing-star-citrus-juicer-300-ml-suction-automatic-with-reactive-automatic-double-closing-system-150-watts-beige-st-5598/ZA01ABB2A0D5836FE49B1Z/p/?o=d9c3561f0ab949eb) |
| 18818 | 2-in-1 car cup holder expander with adjustable phone clamp mount | fail | 51.95 | [Noon](https://www.noon.com/saudi-en/2-in-1-car-cup-holder-phone-mount-universal-adjustable-auto-stand-with-360-rotation-expandable-drink-holder-secure-fit-for-most-vehicles-phones/Z58AED82CFCA7FCFFB0B1Z/p/?o=b4b7c98aaf7f1c2c) |
| 18305 | Portable pop-up cylinder changing room (blue, open top, folds flat into round disc) | pass: no identical item on Noon | - | - |
| 18291 | 15W wireless charging auto-clamp car vent phone holder (orange ring, RGB light strip) | pass: no identical item on Noon | - | - |
| 18110 | Autool digital transmission (gearbox) fluid quality tester with probe and LCD | pass: no identical item on Noon | - | - |
| 18016 | Portable car garage / pop-up folding canopy 3x3 m (blue top, silver steel frame), 1-year warranty | fail | 251.92 | [Noon](https://www.noon.com/saudi-en/gazebo-canopy-outdoor-pop-up-canopy-tent-3x3m-heavy-duty-steel-frame-water-resistant-upf-50-uv-protection-blue/ZC0EA0E158E661F8A38ABZ/p/?o=zc0ea0e158e661f8a38abz-1) |
| 17271 | Offer: portable heated neck/back massager + gel seat cushion | pass: no identical item on Noon | - | - |
| 16963 | 6-in-1 car emergency device: jump starter + tyre inflator + vacuum, 8000mAh, LCD (silver handle unit) | pass: identical item only Sourced Globally, no in-Saudi listing | 767.00 (Sourced Globally) | - |
| 15823 | Offer: portable food warming mat + 3 stainless lunch boxes + thermal bag | pass: no identical item on Noon | - | - |
| 14502 | Smart electric heated towel rack, white, 4 bars + top shelf, side digital display/timer, plug-in | pass: no identical item on Noon | - | - |
| 14211 | 3D holographic LED advertising fan (2 blades, round black base), listed as 32-inch | pass: no identical item on Noon | - | - |
| 13834 | Offer: dual dash cam mirror (cigarette lighter) + wet/dry car vacuum | pass: no identical item on Noon | - | - |
| 13691 | Home ultrasonic tooth calculus/stain remover pen, 5 modes, white, 3 heads (2 scaler tips + mirror) | pass | 84.00 | [Noon](https://www.noon.com/saudi-en/5-modes-ultrasonic-electric-tooth-cleaner-dental-scaler-calculus-remover-teeth-whitening-tartar-plaque-stain-cleaning-tool-premium-type/Z54371309D2C0ECB03B57Z/p/?o=z54371309d2c0ecb03b57z-1) |
| 13648 | Triple-view 1080P dash cam (front + cabin + rear), cigarette-lighter power, Black Box box, 1-year warranty | fail | 99.50 | [Noon](https://www.noon.com/saudi-en/3-channel-1080p-dash-cam-with-3-cameras-170-front-view-120-cabin-and-rear-cameras-night-vision-parking-monitor-g-sensor-loop-recording-reverse-assistance-32gb-memory-card/Z51A18FB79CA64FE10443Z/p/?o=fca004c4e0cb7fea) |
| 13197 | Slim bathroom organizer cabinet: curved clear-lid tissue/top compartment + 2 smoky pull-out drawers, gold handles, white | pass: no identical item on Noon | - | - |
| 12194 | 3-lens dash cam, 4-inch screen body with front lens + swivel cabin lens + rear cam, 1080P, WiFi app (per name), lighter plug | pass: no identical item on Noon | - | - |
| 11111 | Solar-powered rechargeable stand fan with solar panel (orange blades) | pass | 425.00 | [Noon](https://www.noon.com/saudi-en/5-blade-solar-powered-vertical-fan-with-a-remote-control-a-solar-panel-and-2-led-lights-equipped-with-a-giant-internal-battery-and-a-usb-port-for-charging-the-phone-and-various-devices/Z6C33B43F6D647E948EF8Z/p/?o=z6c33b43f6d647e948ef8z-1) |
| 8572 | Car jump starter 26800mAh (400A/800A peak) with wireless phone charging pad, GZ Power case | pass: no identical item on Noon | - | - |
| 4458 | Electronic talking prayer and wudu learning mat for kids (My Prayer print, red controller) | fail | 64.10 | [Noon](https://www.noon.com/saudi-en/electronic-educational-prayer-mat-for-kids-with-36-touch-keys-7-languages-audio-guidance/Z5FFB27000A669DAC3673Z/p/?o=e54df26009acd42c) |
| 21943 | Offer of 4 stretch-mark repair creams (post-pregnancy) | pass: no identical item on Noon | - | - |
| 21776 | WTZZO red 1000W hot air rotating brush (2 brush heads) + gift Fino hair oil 70ml | pass: no identical item on Noon | - | - |
| 21287 | Bundle of 2 hair straightener brushes | pass: no identical item on Noon | - | - |
| 20911 | Ventilated cooling car seat cover with fans (full backrest + seat, black mesh) | pass: no identical item on Noon | - | - |
| 15005 | DENX solar flood light, offer of 3 pieces | pass: no identical item on Noon | - | - |
| 10767 | Wall music boxing trainer, 4 round targets in X frame (Speed Power), Bluetooth, LED | pass: no identical item on Noon | - | - |
| 14204 | DENX 3-in-1 car tire inflator 150PSI + 6000mAh power bank + LED | pass | 195.62 | [Noon](https://www.noon.com/saudi-en/denx-dx2592-multifunctional-car-emergency-kit-portable-digital-tire-inflator-and-air-compressor-6000mah-rechargeable-battery-90w-power-150-psi-led-flashlight-usb-and-type-c/ZCFE536A41482F6611400Z/p/?o=zcfe536a41482f6611400z-1) |
| 12748 | Transparent waterproof leak sealant (EELHOE jar + brush) | fail | 32.90 | [Noon](https://www.noon.com/saudi-en/invisible-sealant-agent100g-waterproof-sealant-transparent-leak-repair-waterproof-glue-super-adhesive-sealant-for-crack-leak-bathroom-kitchen-interior-and-exterior-brush-repair/ZC6246DFF400CFBB4A688Z/p/?o=f50d45007dbafebe) |
| 22948 | 3-in-1 wall heater / clothes dryer / fan with heat-spread rack, remote, 2-year warranty (single unit) | pass: no identical item on Noon | - | - |
| 22929 | Bundle: neck/back massager + spine support pillow | pass: no identical item on Noon | - | - |
| 22925 | Bundle: double camping gas stove + folding table | pass: no identical item on Noon | - | - |
| 22917 | Bundle: clothes dryer with iron + shoe dryer | pass: no identical item on Noon | - | - |
| 14106 | DENX 100W solar flood light IP67 | fail | 76.44 | [Noon](https://www.noon.com/saudi-en/solar-led-flood-light-dx2077-100w-for-indoor-outdoor/Z1CF803BD45C10BD6B57CZ/p/?o=f5eddb8344b41feb) |
| 21627 | Transparent elastic disposable covers 10 pcs (furniture/table) | pass: no identical item on Noon | - | - |
| 22734 | Offer: 4-antenna WiFi repeater + gift Bluetooth call-answering glasses | pass: no identical item on Noon | - | - |
| 22542 | Offer of 3: hair removal spray + soothing cream duo | pass: no identical item on Noon | - | - |
| 15004 | Offer of 2: DENX DX2077 100W solar flood light | pass: no identical item on Noon | - | - |
| 14239 | Solar motion sensor alarm with 6 red LEDs and siren | fail | 75.00 | [Noon](https://www.noon.com/saudi-en/solar-sound-light-alarm-motion-sensor-110-decibels-siren-sound-alert-6leds-flash-warning-strobe-security-alarm-system-for-farm-villa/Z48A5368CAB95149DEE01Z/p/?o=ebeeda1c75ff813e) |
| 13584 | Car windshield cleaner applicator (red/black body, 3 sponge heads, clear cap) | pass: no identical item on Noon | - | - |
| 23009 | Solar wall light 8 LED up/down, 2000mAh, IP65 | pass: no identical item on Noon | - | - |
| 21858 | Stainless steel washer extension lance 63cm with brass T connector (radiator/engine cleaning) | pass: no identical item on Noon | - | - |
| 19778 | Comblite 108-piece socket and screwdriver bit set (black case) | pass: no identical item on Noon | - | - |
| 23003 | 50W solar hanging camping bulb lamp with power bank | pass: no identical item on Noon | - | - |
| 21284 | Round reflective steering wheel sunshade cover | fail | 16.90 | [Noon](https://www.noon.com/saudi-en/car-steering-wheel-sun-shade-cover-thickened-aluminum-foil-full-coverage-steering-wheel-cover-sun-block-anti-heat-steering-wheel-protector-for-car-truck-suv-vang-wheel-covers/Z7F81665CE703B4B6EC9DZ/p/?o=z7f81665ce703b4b6ec9dz-1) |
| 22631 | Offer of 3: Khalaya brightening face cream (green jar) | pass: no identical item on Noon | - | - |
| 21175 | DENX 2500W high-pressure steam cleaner 1000ml + gift 11 cleaning cloths (2-year warranty) | fail | 127.74 | [Noon](https://www.noon.com/saudi-en/the-handheld-steam-cleaner-is-equipped-with-a-2500w-motor-that-provides-high-pressure-high-temperature-steam-for-powerful-cleaning-equipped-with-an-extended-nozzle-and-brush-head-it-heats-up-quickly-making-it-ideal-for-cleaning-air-conditioners-kitch/Z43D9C81AC040959F133BZ/p/?o=z43d9c81ac040959f133bz-1) |
| 21174 | DENX 2500W high-pressure steam cleaner 1000ml + gift 11 cleaning cloths (1/2-year (title says 1 year, name says 2) warranty) | fail | 127.74 | [Noon](https://www.noon.com/saudi-en/the-handheld-steam-cleaner-is-equipped-with-a-2500w-motor-that-provides-high-pressure-high-temperature-steam-for-powerful-cleaning-equipped-with-an-extended-nozzle-and-brush-head-it-heats-up-quickly-making-it-ideal-for-cleaning-air-conditioners-kitch/Z43D9C81AC040959F133BZ/p/?o=z43d9c81ac040959f133bz-1) |
| 17539 | iBeaLee eyelash growth and thickening serum | fail | 16.90 | [Noon](https://www.noon.com/saudi-en/eyelash-serum-promote-thickens-look-of-curls-lifts-lash-enhancing-serum-with-natural-formula-8ml/Z8DBF6DBED4BF26C06653Z/p/?o=b5f287c85639a3bb) |
| 16473 | Mini-vibration peptide lift-up eye cream 20g (silver tube) | pass: no identical item on Noon | - | - |
| 4714 | AC/foam cleaner 650ml | pass: no identical item on Noon | - | - |
| 19543 | Magic plastic and leather polish for cars | pass: no identical item on Noon | - | - |
| 14241 | Solar flame torch garden light pole (96 LED, single) | fail | 41.11 | [Noon](https://www.noon.com/saudi-en/96-led-solar-flame-light-black-34x15x14cm/N29527262A/p/?o=e3cdbf005659931f) |
| 12345 | Adjustable mobile washing machine base 60x40 (138kg) | pass | 109.95 | [Noon](https://www.noon.com/saudi-en/adjustable-mobile-base-with-wheels-and-locking-brakes-for-washing-machines-and-refrigerators/Z9CCF00FC98AC8A92D7E6Z/p/?o=d30db2d0e1827a2c) |
| 22374 | Smart music boxing machine (Bluetooth, gloves) | pass | 149.00 | [Noon](https://www.noon.com/saudi-en/smart-bluetooth-music-boxing-machine-upgrade-version-wall-mounted-adult-workout-equipment-with-gloves/ZC06F7AB1C238B6CAF411Z/p/?o=zc06f7ab1c238b6caf411z-1) |
| 11267 | ART LOOK Beard Growth Oil 30ml | pass: no identical item on Noon | - | - |
| 8574 | Silver Crest SC-1589 blender with grinder jar (2L + 800ml) | pass | 140.00 | [Noon](https://www.noon.com/saudi-en/silvercrest-sc-1589-blender/Z4EFD00BB9F0B8B7C0CCAZ/p/?o=z4efd00bb9f0b8b7c0ccaz-1) |
| 22246 | Solar camping lantern, round white with hook (Type-C) | pass: no identical item on Noon | - | - |
| 22065 | DENX 3-in-1 hair styler brush (straighten/curl), pink-teal | pass | 109.50 | [Noon](https://www.noon.com/saudi-en/denx-dx1387-3-in-1-multifunctional-hair-styling-tool-ceramic-for-curling-straightening-and-creating-lasting-curls/Z4A1DA50673B7D4D9BAFCZ/p/?o=a93ea3170116351a) |
| 21704 | Adhesive wall organizer board (1 large + 2 small pockets), beige | pass: no identical item on Noon | - | - |
| 19830 | Getsun Foam Cleaner 650ml | fail | 28.49 | [Noon](https://www.noon.com/saudi-en/multi-purpose-foam-cleaner-spray-650ml-for-car-interior-car-seats-dashboard-leather-fabric-carpet-vinyl-plastic-upholstery-home-office-multi-surface-deep-cleaning-foam-aerosol-cleaner/Z9A864561B386EF423B2BZ/p/?o=z9a864561b386ef423b2bz-1) |
| 16717 | 4-tier slim rolling storage cart, white plastic slotted baskets | pass: no identical item on Noon | - | - |
| 16470 | Urea 40% + 2% salicylic acid hand & foot cream 150g (mint jar) | pass: no identical item on Noon | - | - |
| 14806 | Three-head car dashboard fan (grey blades, red switches) | pass | 96.00 | [Noon](https://www.noon.com/saudi-en/three-head-car-cooling-fan-12v-360-degree-rotating-two-adjustable-speeds-51-inch-cord-length-portable-cooling-fan-for-suvs-rvs-cars-boats-and-golf-courses/Z93F69A8829145778D7DAZ/p/?o=ea0f0f656a604aca) |
| 13553 | The Pink Stuff cleaning paste | fail | 25.00 | [Noon](https://www.noon.com/saudi-en/magic-cleaning-paste-bigger-tub-850-grams/Z1EE1F917E6BAF559DFDCZ/p/?o=z1ee1f917e6baf559dfdcz-1) |
| 11058 | Smart ear cleaner with camera + app (white/black pen, teal tip) | pass: no identical item on Noon | - | - |
| 22998 | 4G mobile signal booster/repeater for car with LCD + antennas | pass: no identical item on Noon | - | - |
| 23144 | Movie night set: landscape projector + 120in screen + 22000mAh power bank | pass: no identical item on Noon | - | - |
| 23058 | Inflatable kids boxing punching bag (yellow, cartoon print) | pass: no identical item on Noon | - | - |
| 22698 | Car offer: 4-channel dash cam + 2 TOSIER polish sprays | pass: no identical item on Noon | - | - |
| 22622 | OFFROAD solar LED RGB car roof light with remote | pass: no identical item on Noon | - | - |
| 22492 | MF-8080 solar camping lantern with power bank (white square body) | pass: no identical item on Noon | - | - |
| 22327 | Thick waterproof camping rug with tassels (blue geometric) | pass: no identical item on Noon | - | - |
| 22009 | Handheld corded car vacuum, wet/dry, LED light (black/orange) | pass: no identical item on Noon | - | - |
| 21945 | Offer of 3 LUULA self-cleaning air-cushion hair brushes (pink) | pass: no identical item on Noon | - | - |
| 21598 | 12-piece 1/4in CR-V ratchet socket set (JENLEY style, red/black) | fail | 29.99 | [Noon](https://www.noon.com/saudi-en/12pcs-1-4-inch-ratchet-socket-wrench-set-drive-socket-set-with-10-sockets-4-13mm-and-2-way-quick-released-ratchet-handle-and-extension-bar/ZBC27CB5AF676D5122BE2Z/p/?o=zbc27cb5af676d5122be2z-1) |
| 21057 | Heavy-duty CR-V combination cutting pliers (green/black flame handles) | pass: no identical item on Noon | - | - |
| 20834 | 96W universal laptop power adapter, adjustable voltage, 8 tips | fail | 40.00 | [Noon](https://www.noon.com/saudi-en/96w-universal-laptop-charger-power-adapter-with-8-interchangeable-tips-adjustable-voltage-ac-dc-adapter-for-notebook-laptop-devices/Z83277787E278EE7ECC9FZ/p/?o=eba89c538167907c) |
| 20575 | Summer glow set: Anua niacinamide serum + Arencia vitamin C face & eye cream | pass: no identical item on Noon | - | - |
| 19801 | Offer of 2 bee venom eye creams with roller (unbranded beige box) | pass: no identical item on Noon | - | - |
| 19081 | Wireless EMS pulse massager pads with white capsule charging case | pass | 127.90 | [Noon](https://www.noon.com/saudi-en/wireless-unit-muscle-massager-with-remote-control-portable-mini-ems-pulse-massage-patch-rechargeable-electric-back-neck-shoulder-pain-relief-pad-with-charging-case-6-massage-modes-16-intensity-levels/ZC9372DEC15F14BDB5643Z/p/?o=fa6f440e3cf5ff3a) |
| 18922 | Stainless steel batter dispenser funnel with rack 1.2L (Kaosu) | fail | 43.46 | [Noon](https://www.noon.com/saudi-en/pancake-batter-dispenser-funnels-with-stand-stainless-steel-funnel-cake-dispenser-with-stand-great-for-cupcakes-or-any-baked-goods/Z67E5E3CB06F03B6E953FZ/p/?o=e410f20f0228e29a) |
| 18184 | Eyebrow set: rechargeable brow trimmer + brow fixing wax (+ free brow pencil) | pass: no identical item on Noon | - | - |
| 18151 | USB heated plush waist belt with hand pocket, 3 heat levels (grey) | fail | 64.90 | [Noon](https://www.noon.com/saudi-en/heating-waist-belt-usb-powered-heating-pad-with-hand-pockets-electric-heated-waist-belt-for-stomach-and-back-period-cramps-body-joints-pain-3-temperature-levels-control/ZF3B6F5C9E0CD85B3BC38Z/p/?o=c0f39a087fe7b50f) |
| 17625 | 8L foldable camping water bag with tap (beige, mountain print) | fail | 18.40 | [Noon](https://www.noon.com/saudi-en/camping-foldable-water-storage-bag-8l-with-adjustable-tap-food-grade-safe-materials-bpa-free-reusable-foldable-and-portable-design-saves-storage-space-designed-for-outdoor-adventures-and-family-use-easily-handling-travel-and-hiking/Z8219094C08FAD41CD155Z/p/?o=a435159cae42fdcd) |
| 17542 | Be Bodywise rosemary hair serum roll-on 25ml | fail | 33.00 | [Noon](https://www.noon.com/saudi-en/be-bodywise-3-redensyl-rosemary-hair-growth-serum-roll-on-single-bottle-2-anagain-for-thicker-stronger-hair-prevents-hair-loss-stimulates-hair-follicles-suitable-for-all-hair-types-25-ml/Z0234EB620753CD4F03B6Z/p/?o=c0952d3e69c4171a) |
| 17103 | Offer of 4 extendable grey microfiber dusters (280cm pole) | pass: no identical item on Noon | - | - |
| 16460 | Tabletop curling game for kids (red/yellow stones, white board, red/blue 'CURLING' box) | pass: no identical item on Noon | - | - |
| 15977 | Inflatable pool air mat with side handles (neon pink/yellow/blue) | pass: no identical item on Noon | - | - |
| 15816 | Indian herbal hair oil 250ml (Adivasi-style, green label with long-hair woman) | pass: no identical item on Noon | - | - |
| 15626 | Hactc 20L 150W evaporative air cooler | pass: no identical item on Noon | - | - |
| 14812 | Rechargeable dual (twin) fan box, white with blue blades, 3 speeds, Type-C | pass: identical item only Sourced Globally, no in-Saudi listing | 114.00 (Sourced Globally) | [Noon](https://www.noon.com/saudi-en/dual-head-rechargeable-desk-fan-3-speed-control-portable-fan-90-adjustable-personal-fan-with-type-c-charging-for-home-office-bedroom/Z55F2E8C945DB4DDD928DZ/p/?o=e8b265d14617c52f) |
| 13200 | Denx 360 rotating extendable triangle mop, self-wringing (navy/yellow) | pass | 80.10 | [Noon](https://www.noon.com/saudi-en/360-rotating-triangular-mop-set-with-long-handle-hands-free-wet-dry-dual-use-floor-wall-ceiling-corner-cleaner-for-living-room-includes-2-replacement-pads/Z847409DA1BE400414F77Z/p/?o=ae845ab0b770173c) |
| 10910 | USB mini tower fan with side LED light (pink), 3 speeds | pass (identical listing is a marketplace seller; ships-from not confirmed) | 232.19 | [Noon](https://www.noon.com/saudi-en/wave-tech-mini-desktop-tower-fan-bladeless-usb-cooling-fan-with-led-light-pink/Z7FDC5BEF11EF699DDE91Z/p/?o=ef335ba130f6aa8b) |
| 8850 | Yellow peeling oil 30ml (unbranded, Guangzhou Dusi) | pass: no identical item on Noon | - | - |
| 20542 | Red rotating hot air brush with 2 interchangeable brush heads | pass: no identical item on Noon | - | - |
| 22043 | Currency counting machine with counterfeit detection and external display (white/navy) | pass: no identical item on Noon | - | - |
| 19404 | Generic 4K camcorder with flip touch screen, WiFi, IR light, remote | pass: no identical item on Noon | - | - |
| 14519 | RC bumper cars set of 2 (blue and red) with ejecting helmeted drivers | fail | 90.00 | [Noon](https://www.noon.com/saudi-en/captain-chaowing-toddlers-remote-control-cars-for-kids-boys-rc-ejecting-bumper-car-rc-battle-race-car-set-of-2-players-rc-cartoon-car-toys/Z7A211E08F312ED512459Z/p/?o=z7a211e08f312ed512459z-1) |
| 10282 | White/orange cordless 2-in-1 stick and handheld vacuum (home and car), 80W | pass: no identical item on Noon | - | - |
| 6097 | Electric lice removal suction comb (V-comb type, white/blue) | fail | 39.00 | [Noon](https://www.noon.com/saudi-en/electric-lice-comb-electric-head-lice-suction-comb-non-stick-head-lice-treatment-lice-hunting-comb-head-lice-combs-head-lice-hair-cleaners/ZCD59849D9CF862BE55B3Z/p/?o=zcd59849d9cf862be55b3z-1) |
| 21833 | Large foldable green camping chair with cup holder, side pocket and carry bag | fail | 89.00 | [Noon](https://www.noon.com/saudi-en/foldable-camping-chair-with-armrests-and-cup-holder-with-carrying-bag-lightweight-portable-for-beach-and-picnic-ideal-for-trips-and-travel-green-color/Z5896A6B8E8371079D889Z/p/?o=z5896a6b8e8371079d889z-1) |
| 19173 | Epson EcoTank ink-tank 3-in-1 printer (model not stated) | pass: no identical item on Noon | - | - |
| 15616 | Titanic ship humidifier / aroma diffuser 250ml with remote | fail | 87.00 | [Noon](https://www.noon.com/saudi-en/aromatherapy-essential-oil-air-aroma-diffuser-humidifiers-250ml-electric-aroma-air-humidifier-remote-control-ultrasonic-aroma-diffuser-two-spray-modes-aromatherapy-humidifier-for-room/Z3AAAC4E0491C1464C4DCZ/p/?o=z3aaac4e0491c1464c4dcz-1) |
| 14768 | Kids mini electric 3-wheel drift scooter, red spider-web print, with helmet and pads | fail | 299.00 | [Noon](https://www.noon.com/saudi-en/mini-electric-scooter-with-spider-man-design-electric-drift-scooter-that-can-carry-up-to-80-kg-play-your-own-custom-music-via-bluetooth-and-adjust-three-speeds-with-led-lights-and-power-display-equipped-with-three-wheels-the-rear-wheel-is-illuminated/ZDAA55C4FF910D95B3CA7Z/p/?o=zdaa55c4ff910d95b3ca7z-1) |
| 12818 | Hoverboard with go-kart seat attachment (10 inch wheels) | pass: no identical item on Noon | - | - |
| 14238 | Portable 4G LTE pocket WiFi router with SIM slot and colour screen, up to 10 devices | fail | 93.00 | [Noon](https://www.noon.com/saudi-en/mifis-4g-router-with-sim-card-type-c-high-speed-hotspot-4g-portable-wifi-router-wireless-pocket-wifi-portable/Z4E44060C7EF5B469B6CBZ/p/?o=b43fe84068325c8c) |
| 22186 | LAC (Laichy) cordless steam iron with charging base, 2200W, ceramic soleplate | pass: no identical item on Noon | - | - |
| 17847 | Portable electric self-stirring coffee mug, black, 0.5L | pass: no identical item on Noon | - | - |
| 15270 | Butterfly memory-foam cervical pillow (neck and shoulder support) | fail | 75.36 | [Noon](https://www.noon.com/saudi-en/butterfly-shape-memory-foam-pillow-contoured-neck-support-bed-pillow-with-washable-cover-for-side-back-stomach-sleeping-grey/Z014F505ADBE9366B2BE7Z/p/?o=e51c7dfff1231e2f) |
| 14477 | DLC handheld deep-tissue massage gun with 4 heads | fail | 97.85 | [Noon](https://www.noon.com/saudi-en/massager-and-relaxation-machine-4-heads/N53329590A/p/?o=d26b6f1d3dc2ee8e) |
| 13290 | 12V wet and dry canister car vacuum with hose and nozzles (orange/black) | pass: identical item only Sourced Globally, no in-Saudi listing | 104.00 (Sourced Globally) | [Noon](https://www.noon.com/saudi-en/12v-car-vacuum-cleaner-wet-dry-portable-auto-vacuum-with-nozzles-for-car-interior-cleaning/Z531839FF30735204C70BZ/p/?o=fd0ee1e7277a78ff) |
| 9499 | Portable cordless car tyre inflator with digital display and emergency light | pass: no identical item on Noon | - | - |
| 20288 | Sri Shivashakthi 108-herb Indian hair oil (Bhrungamalaka) | fail | 17.05 | [Noon](https://www.noon.com/saudi-en/bhrungamalaka-hair-oil-250-ml/Z61CCC6C90F3526B617ECZ/p/?o=z61ccc6c90f3526b617ecz-1) |

### 2b. Dropped by CLAUDE.md never-sold rules (51)

| Taager id | Our product | Verdict | Noon price (SAR) | Link |
|---|---|---|---|---|
| 13675 | Cordless tool set | dropped: power tools | - | - |
| 15227 | Drilling machine with bit | dropped: power tools | - | - |
| 13222 | Electric paint mixer | dropped: power tools | - | - |
| 13647 | Electric polishing and sanding machine 380W | dropped: power tools | - | - |
| 14563 | Electric car scratch-repair machine | dropped: power tools | - | - |
| 21334 | Car emergency bundle with cordless impact wrench | dropped: power tools | - | - |
| 17374 | Yellow Mercedes ride-on car for kids | dropped: brand look-alike | - | - |
| 18468 | Maserati kids car 12V | dropped: brand look-alike | - | - |
| 17626 | Red Lamborghini ride-on car for kids | dropped: brand look-alike | - | - |
| 16458 | Mercedes ride-on car for kids | dropped: brand look-alike | - | - |
| 16859 | Harley-style electric ride-on | dropped: brand look-alike | - | - |
| 21260 | "Dr. DeWalt" cordless washer and vacuum bundle | dropped: brand look-alike | - | - |
| 21521 | "Dr. DeWalt" cordless washer with car shampoo | dropped: brand look-alike | - | - |
| 17434 | "Google" programmable smart thermostat | dropped: brand look-alike | - | - |
| 21511 | Magic Jellykins toy with Minions characters | dropped: licensed characters | - | - |
| 20443 | Video game console | dropped: gaming | - | - |
| 20449 | Gaming screen and console | dropped: gaming | - | - |
| 20704 | Dual-lens solar camera with SIM slot | dropped: CCTV | - | - |
| 20330 | Car-shaped security camera | dropped: CCTV | - | - |
| 20198 | Dual lens camera | dropped: CCTV | - | - |
| 14912 | Smart waterproof camera for car and home | dropped: CCTV | - | - |
| 22164 | Car monitoring camera | dropped: CCTV | - | - |
| 22568 | HAIZG car grille LED lights | dropped: vehicle parts | - | - |
| 18361 | Car audio amplifier | dropped: vehicle parts | - | - |
| 18371 | Car laser light | dropped: vehicle parts | - | - |
| 22143 | LED work light for cars 12V | dropped: vehicle parts | - | - |
| 18609 | Selenium disulfide shampoo, offer of 4 | dropped: medicine claims | - | - |
| 18625 | Selenium disulfide shampoo, offer of 2 | dropped: medicine claims | - | - |
| 18258 | Herbal lung cleansing spray, bundle of 4 | dropped: medicine claims | - | - |
| 18602 | Herbal varicose vein patch | dropped: medicine claims | - | - |
| 17816 | Bee venom wart removal cream | dropped: medicine claims | - | - |
| 19729 | Herbal anti-itch cream for men, bundle of 3 | dropped: medicine claims | - | - |
| 17162 | "Botox alternative" retinal cream | dropped: medicine claims | - | - |
| 11892 | Heart rate and blood oxygen device | dropped: medicine claims | - | - |
| 17003 | Nose strips for breathing | dropped: medicine claims | - | - |
| 18969 | Nose strips for breathing (second SKU) | dropped: medicine claims | - | - |
| 18360 | Vibration machine for weight loss | dropped: slimming claims | - | - |
| 20231 | Body massager and cellulite removal device | dropped: slimming claims | - | - |
| 20072 | Hat with fan and power bank | dropped: fashion (worn) | - | - |
| 20369 | Multi-purpose camping axe | dropped: weapons | - | - |
| 15335 | Electric shooting games for children | dropped: weapons (toy guns) | - | - |
| 19344 | Selenium disulfide anti-dandruff shampoo, bundle of 3 | dropped: medicine claims (found during check) | - | - |
| 17314 | Kids ride-on jeep (Ford F-150 Raptor copy, "Fott" badge) | dropped: brand look-alike (found during check) | - | - |
| 20217 | High-speed 4WD drift car (BMW M4 copy lettered "BWM") | dropped: brand look-alike (found during check) | - | - |
| 15932 | 3-in-1 RC hovercraft drone (JJRC H36F) | dropped: drone (found during check) | - | - |
| 15550 | Autoto K9 8-inch screen (a tablet) | dropped: tablets (found during check) | - | - |
| 17604 | Screwdriver set (electric) | dropped: power tools (found during check) | - | - |
| 21998 | "Fitness" item that is a pulse oximeter | dropped: medicine claims (found during check) | - | - |
| 17767 | Unbranded copy of a Peter Thomas Roth firming cream | dropped: brand look-alike (found during check) | - | - |
| 19558 | Drift RC car (Porsche 911 body copy) | dropped: brand look-alike (found during check) | - | - |
| 12294 | Car wrench that is a 680 Nm impact wrench | dropped: power tools (found during check) | - | - |
