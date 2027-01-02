export const PARTS=Object.freeze({
 wheel:{name:'Pneumatika a disk',price:55},brake:{name:'Brzdový kotúč',price:45},shock:{name:'Tlmič',price:60},belt:{name:'Rozvodový remeň',price:75},
 oil:{name:'Motorový olej',price:35},coolant:{name:'Chladiaca kvapalina',price:28},oilpan:{name:'Olejová vaňa',price:65},
 fuse:{name:'Poistka',price:15},alternator:{name:'Alternátor',price:85},glass:{name:'Čelné sklo',price:95},light:{name:'Svetlomet',price:42},battery:{name:'Nová nabitá batéria',price:85}
});
export const UPGRADES=Object.freeze({
 turbo:{name:'Turbo uťahovák',price:320,desc:'Skrutkovanie 2× rýchlejšie'},
 boots:{name:'Protišmykové čižmy',price:240,desc:'Imunita voči mlákam'},
 extinguisher:{name:'Veľký hasičák PRO',price:380,desc:'Okamžité hasenie'},
 obd:{name:'Rýchly OBD tablet',price:300,desc:'Diagnostika jedným klikom'},
 charger:{name:'Rýchlo-nabíjačka v2',price:420,desc:'Nabíjanie 2 s namiesto 6'},
 generator:{name:'Záložný generátor',price:650,desc:'Odstráni výpadky prúdu'},
 vacuum:{name:'Automatický vysávač oleja',price:480,desc:'Automaticky uprace mláky'},
 courier:{name:'Expresný kuriér',price:550,desc:'Diely za 1,5 s a o 20 % lacnejšie'},
 coffee:{name:'Kávovar pre zákazníkov',price:390,desc:'Trpezlivosť zákazníkov +30 %'},
 warehouse:{name:'Skladový prístavok',price:600,desc:'Nové pravé krídlo, až 20 objednávok, diely o 10 % lacnejšie',expansion:true},
 paintBooth:{name:'Lakovňa a miešareň',price:800,desc:'Nové ľavé krídlo, namiešaj správnu farbu, rýchlejšie lakovanie',expansion:true}
});
export const blankUpgrades=()=>Object.fromEntries(Object.keys(UPGRADES).map(k=>[k,false]));
export const partPrice=(s,type)=>PARTS[type]?Math.ceil(PARTS[type].price*(s.upgrades.courier?.8:1)*(s.upgrades.warehouse?.9:1)):null;
export const deliveryLimit=s=>s.upgrades.warehouse?20:12;
export const deliveryTime=s=>s.upgrades.courier?1.5:4.0;
export function buyUpgrade(s,key){const u=UPGRADES[key];if(s.phase!=='shop'||!u||s.upgrades[key]||s.cash<u.price)return false;s.cash-=u.price;s.upgrades[key]=true;s.stats.upgrades++;return true}
export function payDebt(s,amount){if(s.phase!=='shop'||!Number.isInteger(amount)||amount<=0)return false;const paid=Math.min(amount,s.cash,s.debt);if(paid<=0)return false;s.cash-=paid;s.debt-=paid;return true}
export function purchasePart(s,type){let price=partPrice(s,type);if(s.phase!=='active'||price===null||s.cash<price||s.deliveries.length>=deliveryLimit(s))return false;s.cash-=price;s.stats.partCosts+=price;s.deliveries.push({type,remaining:deliveryTime(s)});return true;}
