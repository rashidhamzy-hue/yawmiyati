// One Taager catalogue row as the owner's sync stores it (taager_catalog), for the brain's tests.
export function taagerRow(i:number){
 const sku=`SA0101${String(i).padStart(4,"0")}99`;
 const fin:Record<string,unknown>={price:55+i,originalPrice:30+i,profit:25,discounts:[],tieredPricing:[{quantity:1,price:55+i,profit:25},{quantity:2,price:100+2*i,profit:40}]};
 if(i===5)fin.pricingRange={min:60,max:65};
 if(i===6)(fin.discounts as unknown[]).push({type:"sale",price:58,profit:25,startsAt:"2020-01-01T00:00:00",expiresAt:"2099-01-01T00:00:00"});
 const variant={sku,financials:fin,availability:i===4?"not_available":"available",merchantInfo:{orderable:true},analytics:{confirmationRate:i===1?0.8:0,deliveryRate:i===1?0.9:0},
  images:[`https://media.taager.com/${i}-a.jpg`,`https://media.taager.com/${i}-b.jpg`,`https://media.taager.com/${i}-v.mp4`],videos:[],
  description:i===2?"1":"وصف المنتج بالتفصيل مع الاستخدامات. ".repeat(12),specifications:"-",howToUse:"",attributes:[],
  ...(i===3?{bundleItems:[{productId:900,sku:"SA0999000199",quantity:2}]}:{}),faq:i===1?[{question:"هل يناسب المطبخ؟",answer:"نعم"}]:[]};
 return {market:"sa",sku,product_id:1000+i,variant_id:5000+i,item_type:i===3?"bundle":"product",name:`منتج تاجر ${i}`,
  listing:{productId:1000+i,variantId:5000+i,sku,name:`منتج تاجر ${i}`,type:i===3?"bundle":"product",financials:{price:55+i,originalPrice:30+i,profit:25}},
  detail:{productId:1000+i,name:`منتج تاجر ${i}`,country:"SAU",categoryId:553,type:i===3?"bundle":"product",active:true,variant,variant_count:1},alternatives:[],synced_at:"2026-11-27T00:00:00Z",price_changed_at:null};
}
