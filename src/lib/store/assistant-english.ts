import type {MarketCode} from "./markets";
import type {SupportCopy,TalkCopy} from "./assistant-dialect";
import type {CustomerServiceCopy} from "./customer-service-copy";
import {BRAND} from "../brand";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";
import {DELIVERY_FEE} from "../../../supabase/functions/_shared/pricing/offer-rules";
import {formatMoney} from "./money";
/**
 * The helper in English (owner, 31 Dec 2026), for a customer who writes to her in English. The store's pages stay Arabic:
 * nothing here is shown anywhere but in her answers, so it is outside the market dictionary (which refuses Latin letters).
 * The facts are the ones of customer-service-copy.ts, said in English: `src/test/assistant-voice.test.ts` compares every
 * figure of the two. No invented time, price or promise.
 */
const COUNTRY:Readonly<Record<MarketCode,string>>={sa:"Saudi Arabia",ae:"the UAE",om:"Oman",eg:"Egypt",iq:"Iraq"},CURRENCY:Readonly<Record<MarketCode,string>>={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"};
export const countryInEnglish=(market:MarketCode)=>COUNTRY[market];
/** «199 ر.س» → "SAR 199": the figure is never touched. */
export const amountInEnglish=(amount:string,market:MarketCode)=>CURRENCY[market]+" "+(/^[\d,.]*\d/.exec(amount)?.[0]??amount);
const SECTIONS:Readonly<Record<string,string>>={kids:"Kids and babies",home:"Home and decor",kitchen:"Kitchen and coffee",beauty:"Beauty and care",wellness:"Comfort and relaxation",organize:"Smart storage",cleaning:"Cleaning and laundry",appliances:"Home appliances",grooming:"Men's grooming",tools:"Tools",car:"Car accessories"};
export const sectionInEnglish=(slug:string)=>SECTIONS[slug]??null;
export const HOLIDAY_ENGLISH={ramadan:"During Ramadan delivery may take longer than usual.",eid_al_fitr:"During Eid al-Fitr confirming and delivering an order may take longer than usual.",eid_al_adha:"During Eid al-Adha confirming and delivering an order may take longer than usual."} as const;
const PAYMENT="You pay in cash on delivery only. The website takes no online payment.";
const faulty=(days:number)=>`If the product arrives faulty or different from its description, you can ask to return it within ${days} days of receiving the order. Keep your order number.`;
const FACTS:Readonly<Record<MarketCode,{delivery:string;returns:string;orderNote:string}>>={
 sa:{delivery:"Once the order is confirmed, it usually arrives within 2 to 3 days in Riyadh, Jeddah and Dammam, and within 4 to 5 days elsewhere.",returns:"You can ask to return a product within 7 days of receiving the order. Keep your order number; your legal rights are not affected.",orderNote:""},
 ae:{delivery:"Once the order is confirmed, it usually arrives within 24 to 48 hours.",returns:"You can ask to return a product within 7 days of receiving the order. Keep your order number.",orderNote:""},
 om:{delivery:"The delivery time varies from one wilayat to another.",returns:faulty(15),orderNote:""},
 eg:{delivery:"Once the order is confirmed, it usually arrives within 2 working days in Cairo, Giza and Alexandria, within 3 working days in Lower Egypt and Qalyubia, and within 2 to 5 working days elsewhere.",returns:faulty(14)+" The parcel cannot be opened before payment.",orderNote:"The parcel cannot be opened before payment."},
 iq:{delivery:"The delivery time varies from one governorate to another.",returns:faulty(14),orderNote:""},
};
export type SpokenService=Pick<CustomerServiceCopy,"payment"|"shipping"|"delivery"|"returns"|"tracking"|"orderNote"|"preCheckoutNotice">&{paused:string};
export function englishService(market:MarketCode):SpokenService{
 const fee=amountInEnglish(formatMoney(BigInt(DELIVERY_FEE[market]),market),market);
 return {payment:PAYMENT,...FACTS[market],
  shipping:deliveredOn(market)?`Our prices include delivery within ${COUNTRY[market]}. If you order more than one product, delivery counts once: we take off ${fee} for each product after the first.`:`Delivery anywhere in ${COUNTRY[market]} costs ${fee} for the whole order.`,
  tracking:"After you send an order you get a call to confirm it before it is shipped. Keep the order number you see after sending it, for any question about it.",
  preCheckoutNotice:"Ordering on the website is not open right now. You can browse the products and sections.",
  paused:"Ordering is paused for now while we update which products are available. What you chose stays in your basket."};
}
/** The words of assistant-copy.ts that an answer can use. */
export const englishCopy={
 memoryAsk:"Shall I remember the products I showed you and the way you write, for your next visit? It stays in this browser only, for 30 days at most. I do not keep what you write, your name or your number.",
 memoryYes:"Yes, remember",memoryNo:"No",memoryOn:"I remember the products I showed you, in this browser.",memoryForget:"Forget it all",memoryGone:"I forgot everything. Nothing from our talk is left in this browser.",memoryFailed:"This browser does not allow anything to be kept, so I will not remember.",
 giftWhoOptions:["For a man","For a woman","For a child","For the home"] as readonly string[],giftAgeOptions:[{label:"Under 3 years",adds:"عمره سنة واحدة"},{label:"3 to 7 years",adds:"عمره 5 سنوات"},{label:"8 to 12 years",adds:"عمره 10 سنوات"}] as readonly {label:string;adds:string}[],
 budgetOption:(amount:string)=>"Under "+amount,priceOf:(title:string,amount:string)=>"“"+title+"”: "+amount+".",
 compareLead:"Here are the two side by side, each at its published price.",compareNote:"The other details are on each product's page, in Arabic.",
 emptyQuestion:"Write your question and I will help.",tooLong:"Your question is long. Please make it shorter.",
 sectionsLead:"Our sections:",offersLink:"Offers page",helpLink:"Help centre",pageLink:"Product page",
 freeDeliveryYes:(amount:string)=>"Delivery is free for orders from "+amount+", and every product counts towards it.",freeDeliveryNo:"There is no free-delivery offer right now.",
 healthAnswer:"I can't give health advice; it is best to ask a doctor. If you are looking for a product, write its name and I will show you what we have.",
 personForm:"Write your message here and we will get back to you.",aboutThisProduct:"You will find this product's description, details and common questions on its page. Ask me about payment, delivery or returns.",
 pageBoxLead:"From the product's page, in the box:",pageUseLead:"From the product's page, how to use it:",pageSpec:(label:string,value:string)=>"From the product's page: "+label+": "+value+".",
 pageUnknown:"The product's page does not say, and I would rather not guess. Everything we know about it is on its page. I can answer about payment, delivery and returns.",
};
const on=(day:string)=>day?" on "+day:"";
export const english:{talk:TalkCopy;support:SupportCopy}={talk:{
 backAgain:"On your last visit I showed you these. Prices and stock are from the store right now.",
 greeting:country=>`Welcome to ${BRAND.nameLatin}, ${country}. I am ${BRAND.assistantLatin}, your AI helper. Ask me about a product, a gift or delivery, or about your order.`,
 giftWho:"Who is the gift for?",giftAge:"How old is the child?",giftLead:"These would make a good gift:",giftNothing:"I found no gift here that suits this, and I don't want to show you one that doesn't. Try another budget.",
 pickedLead:"This is the product. Its description and details are on its page.",addLead:"You can add it to the basket here:",cheapestLead:"Among the lowest prices:",cheaperLead:"These cost less:",
 noCheaper:"We have nothing cheaper than what I showed you for this.",leastShown:"This one has the lowest price:",moreLead:"Here are some others:",noMore:"We have no others for this.",
 colourAnswer:"The available colours are on each product's page. From here I only know a colour that is in the product's name.",
 compareOne:"I found only one of the two here:",compareNone:"I did not find the two products you asked about.",pairsLead:"These go with it:",pairsNone:"I have nothing confirmed that goes with this product.",
 warrantyAnswer:"We have no confirmed information about a warranty, so I can't promise you one. What is confirmed is the return policy:",
 originalAnswer:"I cannot confirm a product's brand or origin from here. Everything we know about it is on its page.",
 cancelAnswer:"After you send an order you get a call to confirm it, and it is not shipped before that. If you change your mind, say so in the call and it will not be shipped. I have no confirmed information about cancelling after shipping.",
 discountAnswer:"The price on the product's page is the price of the order, and I cannot lower it. All current offers are on the offers page.",
 quantityAnswer:"Some products cost less per piece when you take more than one; you see it on the product's page before you order.",quantityThisYes:"Yes, this product costs less when you take more than one; you see it on its page.",quantityThisNo:"This product has no special price for more than one right now. You choose the quantity in the basket.",
 bestsellersAnswer:"We don't publish sales figures, so I can't rank products by sales. These are the store's own picks:",
 factLead:"",inStock:"Yes, this is available now:",openParcel:"I have no confirmed information about opening the parcel before you pay, so I can't promise it.",
 found:n=>n===1?"I found this for you:":"I found these for you:",foundInBudget:a=>"These are within "+a+":",nothingFits:"I found nothing here that matches. Try another word or browse the sections.",nothingInBudget:a=>"I found nothing that fits within "+a+". Try another budget or browse the sections.",
 askMore:"Tell me who it is for or what you need it for, and I will look through what is available.",callAnswer:"After you send an order you get a call on your number to confirm it, and it is not shipped before that.",
 dontKnow:"I have no confirmed answer to that. I can help with products, delivery and payment, and with anything about your order.",
 damagedLead:"We are sorry about that.",humanNo:"All the details are in the help centre.",offersLead:"All current offers and sets are on the offers page.",
},support:{
 askOrder:e=>`Please write your order number, like ${e}. You saw it on the page after you sent the order.`,askPhone:"And now the mobile number you ordered with. It shows me that the order is yours, and our team uses it to reach you if I open a case.",askContact:"Please write your mobile number or e-mail so our team can reach you.",
 badOrder:e=>`That is not a complete order number. Write it like ${e}.`,badPhone:e=>`The mobile number is not complete. Write it like ${e}.`,badContact:(c,e)=>`I could not read the number or e-mail. Write a mobile number from ${c}, like ${e}, or your e-mail. From outside ${c}, write your e-mail.`,
 otherStore:c=>`This order number is from our store for ${c}. Open that store and ask me there.`,openStore:c=>"Store for "+c,
 notFound:"I found no order with this number and this mobile. Check both and write them again.",notFoundEnd:"I still find no order with these two numbers. I can write down your question for someone on our team to check.",
 limited:"There were too many tries, so looking up orders is paused for about an hour to protect customers. I can write down your question for our team now.",unavailable:"I can't see the order's state right now.",
 noNumber:"Without the order number I can't show its state. If you lost it, I can write down your question and our team will look for it.",
 status:{placed:(n,d)=>`Your order ${n} was registered${on(d)} and is waiting for the confirmation call. It is not shipped before it is confirmed.`,confirmed:(n,d)=>`Your order ${n} was confirmed${on(d)} and is not marked as shipped yet.`,shipped:(n,d)=>`Your order ${n} was shipped${on(d)}. You pay in cash on delivery.`,
  delivered:(n,d)=>`Your order ${n} is marked as delivered${on(d)}.`,cancelled:(n,d)=>`Your order ${n} was cancelled${on(d)} and will not be shipped.`,refused:(n,d)=>`Your order ${n} is marked as not accepted at delivery${on(d)}.`,returned:(n,d)=>`Your order ${n} is marked as returned${on(d)}.`,
  unreachable:(n,d)=>`The delivery partner called you${on(d)} to confirm your order ${n} and got no answer. It is not shipped before it is confirmed.`,lost:(n,d)=>`The parcel of your order ${n} is marked as lost on the way${on(d)}. You pay nothing for it.`},
 late:"It is taking longer than usual, and you are right to ask.",noTime:"I have no confirmed delivery time for your country, so I can't give you a date.",notTooLate:"It is still within the usual time, and I can't name the day it arrives.",
 notDelivered:"The order is not marked as delivered yet. If you no longer want it, I can write down a request to cancel.",onlyFaulty:"Returns here are only for a product that is faulty or different from its description; a change of mind is not included.",windowOver:"By the recorded delivery date, the time for a return is over. I can write down your case for our team to check, but I can't promise a return.",
 sorry:"We are sorry about that.",angry:"You are right to be upset, and we are sorry.",safety:"Your safety comes first: do not use the product, and unplug it. If someone is hurt, call the emergency services or a doctor first.",
 askWhat:"What happened?",askCase:"Shall I open a case for someone on our team to follow?",
 ask:{damaged:"What exactly is wrong with the product?",wrong:"What did you receive, and what did you order?",missing_item:"What is missing from the order?",change:"What would you like to change? For example a new address or another quantity.",return:"Why would you like to return it?",
  refund:"What was the amount for that you want back? Please write the reason.",warranty:"What is the fault, and when did you receive the product?",other:"Write what you need in one message and I will pass it to our team."},
 opened:n=>`I opened your case, number ${n}. Someone on our team will read it`,byPhone:"and contact you on your number.",byMail:"and contact you by e-mail.",
 next:{cancel:"The order is cancelled only once we confirm it to you. If the confirmation call comes first, say that you no longer want it.",cancelShipped:"The order has been shipped, so I can't promise that we can stop it.",change:"The change is made only once we confirm it to you.",call_again:"We will ask the delivery partner to call you again to confirm, so keep your phone near.",
  late:"We will follow the parcel and get back to you. I can't name the day it arrives.",lost_parcel:"We will check the delivery and get back to you.",product:"Keep the product and its box, and take a picture of the problem, because we will ask you for it.",refund:"Our team checks the amount and tells you how and when it is paid back. I have no confirmed way or date now.",other:"I can't name an hour for the reply."},keep:"Keep the case number.",
 already:n=>`Your case is open, number ${n}. Shall I add this message to it?`,added:n=>`I added it to your case ${n}.`,ok:"All right. If you need anything else, write to me.",left:"All right, I stopped here and wrote nothing down.",thanks:"You're welcome.",
 missed:"I have not been able to help you twice now, and I don't want to waste your time. Shall I pass what you wrote to someone on our team?",noHour:"We publish no answer time.",formOff:"Opening cases is switched off right now, so I can't pass your message to our team from here.",failed:"Your message was not sent. What you wrote is kept here; try again in a little while.",tooMany:"We received many messages from you, so I can't take another one now. What you wrote is kept here; try again later.",
 notYours:"An order's state is only for the person who ordered. I need the order number and the mobile number it was ordered with, both together.",cannot:"I can't do that. I can help with our products and with your own order.",which:"I want to understand you well. Which of these is closest?",needOrder:"I need the order number to see its state.",needPhone:"I need the mobile number you ordered with, because I show an order only to its owner.",gotContact:"Got it.",bot:"I am "+BRAND.assistantLatin+", an AI helper, not a person. I answer from the store's information, and if you need a person I pass your message to our team.",
 card:"Don't write card details or a verification code here, and don't give them to anyone. You pay in cash on delivery, and we never ask for them.",
 howToOrder:"1. Open the product, choose the quantity and add it to the basket.\n2. In the basket write your name, mobile, city and address: district, street, and building number or nearest landmark.\n3. Check the total and send the order.\n4. You get a call to confirm it before it is shipped, and you pay in cash on delivery.",
 formHelp:e=>`Write the mobile number in digits only, like ${e}. The address needs the district and the street or the nearest landmark. If a message appears under a field, correct what it says and send again.`,
 o:{noNumber:"I don't have the number",case:"Open a case",no:"No, thanks",cancel:"I no longer want the order",change:"Change the order",call:"Ask for the confirmation call",notArrived:"I did not receive it",problem:"A problem with the product",return:"I want to return it",person:"A message to your team",retry:"Send it again",add:"Yes, add it",faulty:"Faulty or broken",wrong:"I got a different product",mind:"I changed my mind",late:"The order is late",status:"Where is my order?"},
}};
/** Labels of the links under an answer. */
export const LINKS_ENGLISH={policy:"Payment, delivery and returns",all:"All products"} as const;
