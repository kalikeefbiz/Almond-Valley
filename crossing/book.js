// Production rates are for a full crew over a 12-hour working day.
// Water, timber for the boiler and personal needs run round the clock.
export const goods={
  water:'Water',food:'Meals',wood:'Timber',coal:'Coal',metal:'Iron',parts:'Parts'
}
export const names=Object.keys(goods)
export const types={
  field:{name:'Deposit',crew:12},
  heartwell:{name:'Heartwell',crew:4,desc:'Twin turbines lift and filter the aquifer. Burns coal first, then timber.'},
  frontier:{name:'Bunkhouse',group:'Shelter',cost:{wood:24,metal:3},work:22,beds:4,desc:'Four beds. A roof keeps the heat out and leaves space on the next train.'},
  medical:{name:'Infirmary',group:'Shelter',cost:{wood:32,metal:9,parts:2},work:34,crew:2,desc:'Two beds per medic. Treatment brings sick workers back to their feet.'},
  shade:{name:'Mist arbor',group:'Shelter',cost:{wood:18,metal:8},work:18,desc:'Needs a water tower within 26 m. Cools a 17 m radius for 3 water per hot day. Drinking water comes first.'},
  market:{name:'Commons',group:'Shelter',tech:'commons',cost:{wood:54,metal:12,parts:3},work:52,crew:2,desc:'Cooks farm crops with water and fuel. Evening meals, company and a voice in town. Lifts trust and attracts more settlers.'},
  office:{name:'Council hall',group:'Shelter',tech:'charter',cost:{wood:86,metal:38,parts:14},work:95,crew:2,desc:'Elected stewards can manage shifts, settle new families and keep the valley running.'},
  hunter:{name:'Hunting lodge',group:'Supply',crew:4,rate:27,resource:'food',work:29,cost:{wood:35,metal:4},desc:'Hunters bring game back here, cook it and deliver meals to storage. Equip a herd within 34 m.'},
  farm:{name:'Terrace farm',group:'Supply',crew:4,rate:34,resource:'food',work:37,cost:{wood:38,metal:9,parts:2},desc:'Harvests 34 crops per shift. Deliver to a Mess kitchen or Commons. Draws 16 water, more in the heat. Irrigation cuts the bill.'},
  lumber:{name:'Lumber Camp',group:'Supply',crew:4,rate:31,resource:'wood',work:33,cost:{wood:32,metal:5},desc:'Cutters stack logs at a grove within 34 m. Send a Hauler or Master to this saw bay. Coppicing can restore the local stand.'},
  mine:{name:'Pithead',group:'Supply',crew:3,rate:16,resource:'metal',work:38,cost:{wood:34,parts:2},desc:'Screen coal here by steam or hand. Equip iron or coal within 34 m for +25% yield. Workers pile raw material on site. Iron ore goes to a Foundry.'},
  foundry:{name:'Iron Foundry',group:'Works',crew:2,work:44,cost:{wood:36,metal:14,parts:2},desc:'Smelt 1.25 ore into one iron. One smelter runs at half speed. Needs 20 steam, coal and quench water. Mist at 43°C.'},
  salvage:{name:'Reclamation Workshop',group:'Works',crew:2,work:30,cost:{wood:28,metal:8,parts:0},desc:'Recover iron and parts from scrap. One tinker runs at half speed. Cold hammers work without steam.'},
  generator:{name:'Mini Coal Generator',group:'Works',crew:1,work:36,cost:{wood:28,metal:12,parts:2},desc:'Basin only. One tender burns local coal or timber with tower water for 50 steam even during washouts.'},
  kitchen:{name:'Mess kitchen',group:'Supply',crew:1,work:16,cost:{wood:12,metal:2},desc:'Cook crops with water and fuel. Steam kettles serve 14 meals per hour, hearths serve six.'},
  warehouse:{name:'Storehouse',group:'Supply',cost:{wood:33,metal:8},work:23,desc:'Finished storage and freight dock. Holds 200 meals, 160 timber, 120 iron, 100 coal and 50 parts. Shorter hauls mean more time working.'},
  watertower:{name:'Water tower',group:'Supply',cost:{wood:34,metal:18,parts:3},work:41,desc:'Buffers 180 clean water. Needs a pump or Hauler cistern. Supplies mist arbors within 26 m.'},
  workshop:{name:'Workshop',group:'Works',crew:3,rate:6,resource:'parts',cost:{wood:50,metal:20},work:48,desc:'Auto-forges up to 6 parts per shift from iron and timber until 20 are supplied. Pause forging here. Research takes priority.'},
  school:{name:'Field school',group:'Works',crew:2,cost:{wood:38,metal:10},work:40,desc:'Speeds research and trains all workers on shift. Learned hands do more with less time.'},
  utility:{name:'Service yard',group:'Works',crew:2,tech:'service',cost:{wood:45,metal:25,parts:5},work:54,desc:'Machinists service turbines and Clickers with spare parts. Repairs continue while you plan.'},
  fabrication:{name:'Clicker foundry',group:'Works',tech:'rigs',crew:3,cost:{wood:55,metal:36,parts:9},work:73,desc:'Assembles more four-legged machines. Order frames in Fleet, then fit them for work.'},
  reclaim:{name:'Reclaimer',group:'Works',tech:'reclaim',crew:2,cost:{wood:45,metal:28,parts:6},work:55,desc:'Purifies greywater. Returns up to 25% of household consumption with a full crew.'},
  station:{name:'High Noon depot',group:'Works',tech:'rail',crew:2,cost:{wood:50,metal:25,parts:6},work:60,desc:'Establishes a standing exchange with the railway. Supply deliveries every six days.'},
  intake:{name:'Intake',crew:2,desc:'An independent supply. Crew on shift pump fresh water along a trunk line to the Heartwell.'}
}

export const studies={
  insulation:{name:'Cooled homes',branch:'Life',hours:44,cost:{wood:8,metal:3},text:'Retrofit huts for seven people and better heat protection.'},
  irrigation:{name:'Drip lines',branch:'Life',hours:56,cost:{metal:6,parts:2},text:'Farms need half the water. Hot weather takes a smaller toll on crops.'},
  terraces:{name:'Seed terraces',branch:'Life',hours:64,needs:'irrigation',cost:{food:22,metal:4},text:'All farms harvest 22% more food on the same water budget.'},
  forestry:{name:'Coppicing',branch:'Life',hours:78,needs:'irrigation',cost:{water:30,wood:10},text:'Regrow up to 18 logs a day when water exceeds population. Uses up to 4 water daily.'},
  commons:{name:'Public kitchens',branch:'Life',hours:60,needs:'insulation',cost:{food:24},text:'Unlocks the Commons. Workers get together after their shifts.'},
  service:{name:'Field repairs',branch:'Industry',hours:47,cost:{metal:7},text:'Unlocks the service yard. Reinforce workshops, mines, clinics, camps and farms.'},
  winch:{name:'Block and tackle',branch:'Industry',hours:40,cost:{metal:5},text:'Carry 40% more per trip. Unlock larger storehouses and powered site upgrades.'},
  mill:{name:'Belt saws',branch:'Industry',hours:66,needs:'winch',cost:{metal:9,parts:3},text:'Install a lumber mill at a grove. It cuts up to 18 logs daily without a crew.'},
  borer:{name:'Rotary cutters',branch:'Industry',hours:85,needs:'winch',cost:{metal:12,parts:4},text:'Install a self-feeding mine on coal or iron. Only the haul needs a crew.'},
  rigs:{name:'Swappable rigs',branch:'Industry',hours:75,needs:'service',cost:{metal:14,parts:4},text:'Opens Clicker production and specialized tools for farms, mines and timber.'},
  rail:{name:'Rail contract',branch:'Industry',hours:66,cost:{wood:10,metal:8},text:'Build a depot. Exchange surplus and receive scrap from the High Noon Railway.'},
  haulways:{name:'Tow rails',branch:'Industry',needs:'rail',also:['winch'],hours:68,cost:{metal:9,parts:3},text:'Tow Rails supply the electrical grid and 56-unit traction. A washout leaves only local boiler steam.'},
  governor:{name:'Engine governor',branch:'Industry',hours:105,needs:'rigs',cost:{metal:20,parts:7},text:'Turbines and Clickers wear half as fast. Cuts boiler and Clicker fuel use by a third.'},
  survey:{name:'Sounding rod',branch:'Water',hours:57,cost:{metal:6,parts:2},text:'Trace springs and scout routes across the ridge.'},
  pumps:{name:'Self-priming pumps',branch:'Water',hours:77,needs:'survey',also:['winch'],cost:{metal:12,parts:4},text:'Pump a secured spring all day. Carry water from the tank or connect a main to free the tenders.'},
  pipes:{name:'Pressure mains',branch:'Water',hours:71,needs:'survey',cost:{metal:12,parts:3},text:'Run permanent lines from frontier springs to the Heartwell.'},
  reclaim:{name:'Condensers',branch:'Water',hours:88,needs:'pipes',cost:{metal:10,parts:5},text:'Unlocks the reclaimer and a second level of Heartwell upgrades.'},
  charter:{name:'Valley charter',branch:'Council',hours:135,needs:'commons',also:['governor','pipes'],cost:{food:65,parts:12},text:'Transfer day-to-day operations to an elected council. Opens a path to retirement.'}
}

export const rigs={
  master:{name:'Master',action:'Builds from the work queue unless you post it to a deposit.'},
  agriculture:{name:'Cultivator',type:'farm',action:'Tends one farm through the night. Needs irrigation water.'},
  excavation:{name:'Excavator',type:'mine',action:'Mines coal or iron for the linked pithead.'},
  harvesting:{name:'Harvester',type:'lumber',action:'Fells junipers. A Hauler or Master must lift the logs.'},
  maintenance:{name:'Fitter',action:'Repairs the turbines and other Clickers using spare parts.'},
  hauling:{name:'Hauler',action:'Collects logs, ore, raw coal, scrap, finished goods and clean water for unpiped towers.'}
}

export const trades={
  scrap:{name:'Rail salvage',give:{},take:{metal:30,wood:12}},
  tools:{name:'Parts consignment',give:{food:44},take:{parts:14,metal:10}},
  food:{name:'Grain wagon',give:{metal:19},take:{food:96}},
  water:{name:'Water tender',give:{wood:30},take:{water:150}},
  iron:{name:'Smelter contract',give:{food:60},take:{metal:72}},
}
export const buildTypes=Object.keys(types).filter(k=>types[k].group)
export const patchCost={parts:5}
export const frameCost={wood:28,metal:38,parts:12}
export const expeditionCost={food:17,water:9}
export const claimCost={wood:27,parts:4}
export const pipeCost={wood:28,metal:32,parts:6}
export const jobNames={build:'Build',upgrade:'Retrofit',scout:'Survey',claim:'Secure',connect:'Lay pipe',repair:'Repair',well:'Improve'}
export const firstNames=[
  ['Tomas','Emil','Joaquin','Rafael','Vance','Abel','Alonzo','Claude','Ellis','Reed'],
  ['Mina','Yuna','Mei','Lin','Vera','Sol','Esme','Sora','Nia','Emmeline'],
  ['Orson','Alden','Silas','Horus','Ernest','Abraham','Gus','Bill','Graham','Myles'],
  ['Ruth','Jessa','May','Hattie','Asha','Anya','Ida','Olive','Ezra','Alice'],
  ['Diego','Miguel','Bruno','Pedro','Carlos','Juan','Dax','Ivo','Jon','Kito'],
  ['Nell','Emilia','Grace','Frances','Cate','Ana','Hester','Elke','Tess','Florence'],
  ['Noah','Luka','Zach','Henry','George','Kade','Leon','Vern','Eli','Basil'],
  ['Iris','Celia','Joni','Rosa','Kit','Anna','Amira','April','Jane','Thea'],
  ['Della','Rina','Henrietta','Eva','Maren','Bella','Beth','Irene','Mabel','Fern'],
  ['Harlan','Bram','Jack','Otis','James','Angus','Seth','Wes','Zane','Pablo']
]
export const lastNames=['Rowe','Shen','Pike','Cross','Reyes','Mercer','Sloan','Bell','Dunn','Voss','Shaw','Hayes','Oak','Hale','Ford','Carter','Frost','Ash','Ridge','Gold','Grant','Hughes','Vega','Miller']
