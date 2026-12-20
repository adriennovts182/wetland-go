/* Wetland Go: species, quiz questions, ranks and badges */
(function(){
/* ---------- species ---------- */
/* zones: lagoon edge mud mangrove fern pond garden sky ; t: d=dawn y=day k=dusk n=night */
const SP=[
 {id:'purpleheron',n:'Purple heron',s:'Ardea purpurea',g:'Birds',z:['fern','edge'],t:'dyk',r:1,tier:'Common',sp:.6,f:"A tall, shy heron with a rust-coloured neck striped in black. It nests in the mangrove fern beds here, which is why the bird hide looks over them."},
 {id:'littleegret',n:'Little egret',s:'Egretta garzetta',g:'Birds',z:['mud','edge','pond'],t:'dyk',r:1,tier:'Common',m:1,sp:.8,f:"Snow white, with a black bill, black legs and yellow feet. Most of the ones here are winter visitors, commonest from September to April."},
 {id:'chineseegret',n:'Chinese egret',s:'Egretta eulophotes',g:'Birds',z:['mud'],t:'dy',tide:'low',r:0.1,tier:'Rare',m:1,sp:.9,st:'Vulnerable',f:"One of the rarest egrets in the world. It breeds on small islands off East Asia and stops here on migration. Look for a yellow bill and a shaggy crest."},
 {id:'adjutant',n:'Lesser adjutant',s:'Leptoptilos javanicus',g:'Birds',z:['mud','edge'],t:'dy',r:0.1,tier:'Rare',sp:.4,st:'Vulnerable',f:"A big stork with a bare head and a heavy bill. It's a rare sight here, so count yourself lucky if one stalks across the mud."},
 {id:'nightheron',n:'Black-crowned night heron',s:'Nycticorax nycticorax',g:'Birds',z:['edge','pond','mangrove'],t:'kn',r:1,tier:'Common',sp:.5,f:"Stocky, with a black cap and back and red eyes. It rests in the trees by day and comes out to fish at dusk and through the night."},
 {id:'striatedheron',n:'Striated heron',s:'Butorides striata',g:'Birds',z:['edge','mangrove'],t:'dyk',r:0.4,tier:'Uncommon',sp:.5,f:"A small heron that crouches very still at the water's edge. Some have been seen dropping bits of bait on the water to lure fish closer."},
 {id:'collaredkf',n:'Collared kingfisher',s:'Todiramphus chloris',g:'Birds',z:['mangrove','edge'],t:'dy',r:1,tier:'Common',sp:1,f:"Bright turquoise with a white collar, and here all year round. In the mangroves it eats a lot of crabs as well as fish."},
 {id:'storkbillkf',n:'Stork-billed kingfisher',s:'Pelargopsis capensis',g:'Birds',z:['edge','pond'],t:'dy',r:0.4,tier:'Uncommon',sp:.9,f:"One of the biggest kingfishers, with a huge red bill. You often hear its loud, laughing call along the water before you see it."},
 {id:'waterhen',n:'White-breasted waterhen',s:'Amaurornis phoenicurus',g:'Birds',z:['garden','pond','edge'],t:'dyk',r:1,tier:'Common',sp:.8,f:"A common resident that walks the muddy edges, flicking its tail. Its white face and rusty red under the tail make it easy to pick out."},
 {id:'kite',n:'Brahminy kite',s:'Haliastur indus',g:'Birds',z:['sky'],t:'y',r:0.4,tier:'Uncommon',sp:1.3,f:"A chestnut bird of prey with a white head that soars over the coast and snatches food from the water. The observation tower gives the best view."},
 {id:'redshank',n:'Common redshank',s:'Tringa totanus',g:'Birds',z:['mud'],t:'dyk',tide:'low',r:0.4,tier:'Uncommon',m:1,sp:1,f:"A wader with bright orange-red legs. It breeds in Europe and northern Asia and spends the winter feeding on mudflats like these."},
 {id:'swallow',n:'Pacific swallow',s:'Hirundo tahitica',g:'Birds',z:['sky'],t:'dyk',r:1,tier:'Common',sp:1.6,f:"A small resident swallow that hawks insects low over the water, often in pairs. Look for its rusty throat as it turns."},
 {id:'bulbul',n:'Yellow-vented bulbul',s:'Pycnonotus goiavier',g:'Birds',z:['garden'],t:'dy',r:1,tier:'Common',sp:1,f:"A cheerful, noisy garden bird with a yellow patch under its tail. It's often one of the first birds you hear in the morning."},
 {id:'mudskipper',n:'Mudskipper',s:'Several species',g:'Mud and water',z:['mud'],t:'dyk',tide:'low',r:1,tier:'Common',sp:1.2,f:"A fish that lives half out of water. It breathes through its wet skin and the lining of its mouth, and skips across the mud using its fins."},
 {id:'fiddler',n:'Fiddler crab',s:'Several species',g:'Mud and water',z:['mud'],t:'dyk',tide:'low',r:1,tier:'Common',sp:.9,f:"Males wave one giant claw to impress females and warn off rivals. They pop out of their burrows when the tide goes out."},
 {id:'mudlobster',n:'Mud lobster',s:'Thalassina anomala',g:'Mud and water',z:['mangrove'],t:'kn',r:0.4,tier:'Uncommon',sp:.3,f:"Rarely seen, but you'll spot its work: tall mounds of mud dug up from its burrows, some over a metre high. The digging brings nutrients up for the mangroves."},
 {id:'archerfish',n:'Archerfish',s:'Toxotes sp.',g:'Mud and water',z:['lagoon','edge'],t:'dy',tide:'high',r:0.4,tier:'Uncommon',sp:.7,f:"It spits a jet of water to knock insects off leaves above the surface, then gobbles them up when they fall."},
 {id:'horseshoe',n:'Mangrove horseshoe crab',s:'Carcinoscorpius rotundicauda',g:'Mud and water',z:['mud'],t:'kn',tide:'low',r:0.1,tier:'Rare',sp:.3,f:"Not a true crab at all. Horseshoe crabs have been around for over 400 million years and have blue blood. Recorded here, but rarely seen."},
 {id:'monitor',n:'Asian water monitor',s:'Varanus salvator',g:'Mud and water',z:['lagoon','edge','mangrove'],t:'dy',r:1,tier:'Common',sp:.6,f:"One of the world's biggest lizards and a strong swimmer. It patrols the channels and banks looking for anything it can eat."},
 {id:'firefly',n:'Fireflies',s:'Family Lampyridae',g:'Bugs and plants',z:['mangrove','edge'],t:'n',r:0.4,tier:'Uncommon',sp:.5,f:"Small beetles that flash light to find a mate. In some mangroves whole trees blink together."},
 {id:'weaverant',n:'Weaver ant',s:'Oecophylla smaragdina',g:'Bugs and plants',z:['garden','mangrove'],t:'dy',r:0.4,tier:'Uncommon',sp:.5,f:"Teams of these ants pull leaves together while others glue them with silk from their larvae, building leaf nests in the trees."},
 {id:'bruguiera',tier:'Always there',n:'Bruguiera hainesii',s:'Bruguiera hainesii',g:'Bugs and plants',z:['fixed'],t:'dykn',r:0,sp:0,st:'Critically endangered',f:"A very rare mangrove tree that has been planted at the wetland to help save it. It's one of the three threatened species that earned the site its Ramsar listing."}
];
const byId=Object.fromEntries(SP.map(s=>[s.id,s]));
/* each entry: question, answers (first one is correct), short explanation */
const WQ=[
 ['When did this wetland become a Ramsar site, a wetland of international importance?',['2016','1996','2006'],'It was listed on 22 October 2016.'],
 ['About how long is the boardwalk through the mangroves?',['1.5 km','150 m','15 km'],'The boardwalk runs about 1.5 km, roughly a 45 minute walk.'],
 ['About how big is the wetland?',['24 hectares','2 hectares','2,400 hectares'],'It covers about 24 hectares, small for a Ramsar site.'],
 ['What is the main habitat here?',['Mangrove forest','Mountain rainforest','Coral reef'],'It is the last patch of the mangroves that once lined Kota Kinabalu\u2019s coast.'],
 ['Where does water from the wetland flow out to?',['Likas Bay','Kinabatangan River','Lake Kenyir'],'A canal on the north side links it to Likas Bay and the South China Sea.'],
 ['When are migrant birds most common here?',['September to April','May to August','All year the same'],'Many egrets and waders arrive from northern Asia for those months.'],
 ['Which of these was once a name for this wetland?',['Kota Kinabalu City Bird Sanctuary','Kinabalu Park','Tabin Wildlife Reserve'],'It was also called Likas Swamp before becoming the Wetland Centre.'],
 ['About how many bird species have been recorded here?',['Around 80 to 90','Around 8','Around 800'],'Sources count roughly 80 to 90 resident and migrant species.'],
 ['Why are mangroves important for fish?',['They are a nursery for young fish','Fish never enter mangroves','They keep all fish out of the sea'],'Young fish and prawns shelter among the roots before heading out to sea.'],
 ['Which Malaysian state is this wetland in?',['Sabah','Sarawak','Johor'],'It sits in Likas, Kota Kinabalu, on Sabah\u2019s west coast.'],
 ['Which three threatened species helped earn the site its Ramsar listing?',['A mangrove tree, the Chinese egret and the lesser adjutant','A tiger, an orangutan and a rhino','A turtle, a dolphin and a shark'],'The tree is Bruguiera hainesii, which is critically endangered.']
];
const QZ={
 purpleheron:[['Where do purple herons nest at this wetland?',['In the mangrove fern beds','On the boardwalk roof','In burrows in the mud'],'The bird hide looks over their nesting colony in the ferns.'],['What does a purple heron\u2019s neck look like?',['Rusty brown with black stripes','Bright yellow','Plain white'],'That striped rusty neck helps it hide among reeds and ferns.']],
 littleegret:[['What colour are a little egret\u2019s feet?',['Yellow','Black','Red'],'Its legs are black but its feet are yellow, as if it stepped in paint.'],['When are little egrets most common here?',['September to April','June to August','Only at night'],'Most are winter visitors from further north.']],
 chineseegret:[['How threatened is the Chinese egret?',['Vulnerable','Not threatened at all','Extinct'],'It is listed as Vulnerable, one of the rarest egrets.'],['Why does the Chinese egret come to this wetland?',['To stop and feed on migration','To nest in the fern beds','It lives here all year'],'It breeds on islands off East Asia and stops here on migration.']],
 adjutant:[['What kind of bird is the lesser adjutant?',['A stork','An eagle','A duck'],'It is a large stork with a bare head and a heavy bill.'],['How threatened is the lesser adjutant?',['Vulnerable','Not threatened at all','Extinct'],'It is listed as Vulnerable and rarely seen here.']],
 nightheron:[['When does the black-crowned night heron usually feed?',['At dusk and through the night','Only at midday','It never feeds in water'],'It rests in trees by day and fishes after dark.'],['What colour are its eyes?',['Red','Blue','Green'],'Its red eyes stand out against its black cap.']],
 striatedheron:[['What clever trick do some striated herons use?',['Dropping bait on the water to lure fish','Singing to fish','Digging fish out of burrows'],'Some have been seen dropping insects or crumbs to attract fish.'],['How does a striated heron usually hunt?',['Crouching very still at the water\u2019s edge','Soaring high over the sea','Chasing fish underwater'],'It waits motionless, then strikes fast with its bill.']],
 collaredkf:[['What does the collared kingfisher often eat in the mangroves?',['Crabs','Fruit','Seeds'],'It eats crabs as well as fish and insects.'],['How did the collared kingfisher get its name?',['From the white ring around its neck','From its red bill','From its loud song'],'A clean white collar sits under its turquoise head.']],
 storkbillkf:[['What colour is the stork-billed kingfisher\u2019s huge bill?',['Red','Blue','Black'],'Its big red bill is one of the largest of any kingfisher.'],['How do people often notice it before seeing it?',['By its loud, laughing call','By its bright light','By the smell'],'Its loud cackling call carries along the water.']],
 waterhen:[['What colour is a white-breasted waterhen\u2019s face?',['White','Red','Blue'],'Its white face and breast contrast with its dark back.'],['Does the white-breasted waterhen live here all year?',['Yes, it is a resident','No, it only visits in winter','No, it only flies over'],'It is a common resident of the wetland.']],
 kite:[['What colour is a Brahminy kite\u2019s head?',['White','Black','Green'],'It has a white head and chest with a chestnut body.'],['What kind of bird is the Brahminy kite?',['A bird of prey','A wader','A parrot'],'It soars over the coast and snatches food from the water.']],
 redshank:[['What colour are a common redshank\u2019s legs?',['Orange-red','Black','Blue'],'Its bright legs give it its name.'],['Where do common redshanks breed?',['Europe and northern Asia','Here in the mangroves','Australia'],'They come here to feed during the northern winter.']],
 swallow:[['What does the Pacific swallow eat?',['Insects it catches in the air','Fish','Seeds'],'It hawks insects low over the water.'],['What colour is a Pacific swallow\u2019s throat?',['Rusty red','Bright yellow','Pure white'],'The rusty throat shows as it turns in flight.']],
 bulbul:[['Where is the yellow-vented bulbul\u2019s yellow patch?',['Under its tail','On its head','On its wings'],'The yellow vent under the tail gives it its name.'],['Where do you usually find yellow-vented bulbuls?',['In gardens and trees near people','Far out at sea','Deep in caves'],'It is a common, noisy garden bird.']],
 mudskipper:[['What kind of animal is a mudskipper?',['A fish','A frog','A lizard'],'It is a fish that spends much of its time out of water.'],['How does a mudskipper breathe out of water?',['Through its wet skin and the lining of its mouth','Through lungs like a frog','It holds its breath for days'],'It must keep its skin wet, so it rolls in puddles.']],
 fiddler:[['Why do male fiddler crabs wave their giant claw?',['To attract females and warn off rivals','To catch birds','To dig their burrows'],'Each species has its own waving style.'],['When do fiddler crabs come out to feed?',['At low tide','Only at high tide','Never, they stay underground'],'They feed on the exposed mud when the tide is out.']],
 mudlobster:[['What does the mud lobster build?',['Tall mounds of mud','Nests in trees','Webs between roots'],'Its mounds can stand over a metre high.'],['When is the mud lobster most active?',['At night','At midday','Only in winter'],'It mostly works at night, so people see its mounds more than the animal.']],
 archerfish:[['How does an archerfish catch insects?',['It spits a jet of water at them','It jumps into trees','It uses a sticky tongue'],'The jet knocks insects off leaves into the water.'],['Where does an archerfish aim its jet?',['At leaves above the water','At the sea floor','At other fish'],'It aims up at insects resting on overhanging leaves.']],
 horseshoe:[['Is the horseshoe crab a true crab?',['No, it is closer to spiders and scorpions','Yes, it is a true crab','No, it is a kind of fish'],'Despite its name, it is not a crab at all.'],['What colour is a horseshoe crab\u2019s blood?',['Blue','Red','Green'],'Its blood carries copper, which makes it blue.']],
 monitor:[['What kind of animal is the Asian water monitor?',['A lizard','A snake','A crocodile'],'It is one of the biggest lizards in the world.'],['Can the Asian water monitor swim?',['Yes, it is a strong swimmer','No, it avoids water','Only as a baby'],'It swims well and patrols the channels.']],
 firefly:[['Why do fireflies flash?',['To find a mate','To scare off rain','To cook their food'],'Each species has its own flash pattern.'],['What kind of animal is a firefly?',['A beetle','A fly','A moth'],'Despite the name, fireflies are beetles.']],
 weaverant:[['What do weaver ants use to glue leaves together?',['Silk from their larvae','Tree sap','Mud'],'Workers hold larvae like glue sticks to stitch leaves.'],['Where do weaver ants build their nests?',['In trees, from living leaves','Underground','Inside rocks'],'Teams pull leaves together to make leaf nests.']],
 bruguiera:[['How threatened is the mangrove tree Bruguiera hainesii?',['Critically endangered','Not threatened at all','Extinct'],'It is one of the rarest mangrove trees.'],['Why does Bruguiera hainesii grow at this wetland?',['It was planted here to help save it','It is a weed that spread here','It was brought as a garden plant'],'Planting it here is a conservation measure.']]
};
/* harder questions for uncommon and rare animals */
const QH={
 striatedheron:['What is the striated heron\u2019s scientific name?',['Butorides striata','Ardea purpurea','Egretta garzetta'],'Butorides striata. The purple heron is Ardea purpurea and the little egret Egretta garzetta.'],
 redshank:['What is the common redshank\u2019s scientific name?',['Tringa totanus','Hirundo tahitica','Pycnonotus goiavier'],'Tringa totanus. The other two are the Pacific swallow and yellow-vented bulbul.'],
 storkbillkf:['What is the stork-billed kingfisher\u2019s scientific name?',['Pelargopsis capensis','Todiramphus chloris','Haliastur indus'],'Pelargopsis capensis. Todiramphus chloris is the collared kingfisher.'],
 kite:['What is the Brahminy kite\u2019s scientific name?',['Haliastur indus','Leptoptilos javanicus','Nycticorax nycticorax'],'Haliastur indus. The others are the lesser adjutant and night heron.'],
 archerfish:['Which genus do archerfish belong to?',['Toxotes','Periophthalmus','Varanus'],'Toxotes. Periophthalmus is a mudskipper genus and Varanus the monitor lizards.'],
 mudlobster:['What is the mud lobster\u2019s scientific name?',['Thalassina anomala','Carcinoscorpius rotundicauda','Oecophylla smaragdina'],'Thalassina anomala. The others are the mangrove horseshoe crab and the weaver ant.'],
 firefly:['Which beetle family do fireflies belong to?',['Lampyridae','Formicidae','Ardeidae'],'Lampyridae. Formicidae are ants and Ardeidae are herons.'],
 weaverant:['What is the weaver ant\u2019s scientific name?',['Oecophylla smaragdina','Thalassina anomala','Toxotes jaculatrix'],'Oecophylla smaragdina. The others are the mud lobster and an archerfish.'],
 chineseegret:['What is the Chinese egret\u2019s scientific name?',['Egretta eulophotes','Egretta garzetta','Ardea purpurea'],'Egretta eulophotes. Egretta garzetta is its common cousin, the little egret.'],
 adjutant:['What is the lesser adjutant\u2019s scientific name?',['Leptoptilos javanicus','Haliastur indus','Butorides striata'],'Leptoptilos javanicus. The others are the Brahminy kite and striated heron.'],
 horseshoe:['What is the mangrove horseshoe crab\u2019s scientific name?',['Carcinoscorpius rotundicauda','Thalassina anomala','Varanus salvator'],'Carcinoscorpius rotundicauda. The site also records a second horseshoe crab, Tachypleus tridentatus.']
};
const WQH=[
 ['What is this wetland\u2019s number on the Ramsar list?',['2290','1290','229'],'It is Ramsar site number 2290.'],
 ['About how many fish species have been recorded here?',['About 21','About 2','About 210'],'The site record lists 21 fish species, including mudskippers and archerfish.'],
 ['Which mangrove trees dominate the main mangrove zone here?',['Rhizophora','Avicennia','Sonneratia'],'Rhizophora apiculata is the dominant tree in the main zone.'],
 ['Which mangrove trees grow first along the water\u2019s edge here?',['Avicennia','Rhizophora','Bruguiera'],'Avicennia forms the pioneer zone along the channels.'],
 ['What kind of plant covers at least a tenth of the site?',['Mangrove ferns','Oil palms','Lotus'],'Mangrove ferns of the genus Acrostichum, where purple herons nest.'],
 ['How many globally threatened species helped the site qualify for the Ramsar list?',['3','1','10'],'Bruguiera hainesii, the Chinese egret and the lesser adjutant.'],
 ['Where does salty tidal water enter the wetland?',['Through a canal on its north side','Through underground springs','Over the hills to the south'],'A single canal at the north boundary links it to Likas Bay.']
];
const TIERQ={Common:{n:3,pass:2},Uncommon:{n:4,pass:3},Rare:{n:5,pass:4}};

/* ranger ranks by number of species won (22 in all) */
const RANKS=[[0,'Junior Ranger'],[3,'Trail Ranger'],[7,'Mangrove Ranger'],[12,'Senior Ranger'],[17,'Expert Ranger'],[22,'Wetland Guardian']];
/* badges: sets of species, plus two achievements */
const BADGES=[
 {id:'herons',n:'Heron family',d:'Win all five herons and egrets',set:['purpleheron','littleegret','chineseegret','nightheron','striatedheron'],c:'#6f7386'},
 {id:'kingfishers',n:'Kingfisher pair',d:'Win both kingfishers',set:['collaredkf','storkbillkf'],c:'#1d9cc2'},
 {id:'mudflat',n:'Mudflat explorer',d:'Win four animals of the mudflats',set:['mudskipper','fiddler','redshank','horseshoe'],c:'#8a6a45'},
 {id:'night',n:'Night shift',d:'Win three animals of the night',set:['nightheron','mudlobster','firefly'],c:'#23365e'},
 {id:'rare',n:'Rare finds',d:'Win all three rare animals',set:['chineseegret','adjutant','horseshoe'],c:'#c9a227'},
 {id:'sky',n:'Sky watcher',d:'Win the kite and the swallow',set:['kite','swallow'],c:'#3d8fc4'},
 {id:'garden',n:'Garden friends',d:'Win three garden animals',set:['bulbul','waterhen','weaverant'],c:'#6f9e40'},
 {id:'water',n:'Water life',d:'Win the archerfish, monitor and mudskipper',set:['archerfish','monitor','mudskipper'],c:'#2f7f93'},
 {id:'tree',n:'Tree guardian',d:'Win the rare mangrove tree',set:['bruguiera'],c:'#2f7a3c'},
 {id:'lv5',n:'Level 5 champion',d:'Win any animal at level 5',test:S=>Object.values(S.found).some(f=>(f.lvl||0)>=5),c:'#d8322a'},
 {id:'stage1',n:'Stage champion',d:'Take Bakau Stage once',test:S=>(S.stageWins||0)>=1,c:'#c9861a'},
 {id:'stage5',n:'Stage legend',d:'Take Bakau Stage five times',test:S=>(S.stageWins||0)>=5,c:'#8a3fb8'},
 {id:'scholar',n:'Perfect scholar',d:'Get every answer right in 10 quizzes',test:S=>(S.perfect||0)>=10,c:'#7a4fc2'}
];
const HAB={lagoon:'Open water',edge:'Water\u2019s edge',mud:'Mudflats',mangrove:'Mangrove forest',fern:'Fern beds',pond:'Pond',garden:'Gardens',sky:'In the sky',fixed:'Rare mangrove planting'};
const TIMES={d:'Dawn',y:'Day',k:'Dusk',n:'Night'};
const SOURCES=[
 ['Ramsar Sites Information Service: Kota Kinabalu Wetland','https://rsis.ramsar.org/ris/2290'],
 ['Kota Kinabalu Wetland Centre, Wikipedia','https://en.wikipedia.org/wiki/Kota_Kinabalu_Wetland_Centre'],
 ['Sabah Tourism: Kota Kinabalu Wetlands','https://sabahtourism.com/destination/kota-kinabalu-wetlands/'],
 ['eTawau: Kota Kinabalu Wetland Centre','https://www.etawau.com/Geography/Sabah/2_WestCoastDivision/KotaKinabalu/PlacesToGo/Wildlife/Wetland_Centre.htm']
];
function rankFor(n){let r=RANKS[0];for(const x of RANKS)if(n>=x[0])r=x;return r;}
function nextRank(n){return RANKS.find(x=>x[0]>n)||null;}
function badgeEarned(b,S){return b.test?b.test(S):b.set.every(id=>S.found[id]);}
function score(S){const f=Object.values(S.found);return f.length*100+f.reduce((a,x)=>a+(x.lvl||1)*10,0)+BADGES.filter(b=>badgeEarned(b,S)).length*50+(S.stageWins||0)*150;}


/* contest stats: attack, defence, energy on a 1 to 10 scale (game settings, loosely based on size and habits) */
const STATS={purpleheron:[7,5,6],littleegret:[5,4,5],chineseegret:[6,6,6],adjutant:[8,7,8],nightheron:[5,5,5],striatedheron:[6,4,4],collaredkf:[6,3,4],storkbillkf:[8,4,5],waterhen:[3,5,5],kite:[8,5,6],redshank:[4,4,4],swallow:[5,3,3],bulbul:[3,3,3],mudskipper:[3,5,4],fiddler:[5,6,3],mudlobster:[4,8,5],archerfish:[6,3,4],horseshoe:[3,10,7],monitor:[8,7,8],firefly:[2,3,3],weaverant:[5,5,3]};
/* habitat types for Bakau Stage: water beats mud, mud beats air, air beats water */
const TYPE={kite:'air',swallow:'air',collaredkf:'air',storkbillkf:'air',bulbul:'air',firefly:'air',littleegret:'air',chineseegret:'air',archerfish:'water',monitor:'water',purpleheron:'water',nightheron:'water',striatedheron:'water',horseshoe:'water',mudskipper:'mud',fiddler:'mud',mudlobster:'mud',adjutant:'mud',redshank:'mud',waterhen:'mud',weaverant:'mud'};
const TIERM={Common:1,Uncommon:1.15,Rare:1.35};
function statFor(id,lvl){const b=STATS[id];if(!b)return null;const sp=byId[id],m=(TIERM[sp.tier]||1)*(1+.12*((lvl||1)-1));return {atk:Math.round(b[0]*10*m),def:Math.round(b[1]*10*m),hp:Math.round(30+b[2]*12*m)};}
const LEARN={name:'Learning Centre',where:'the Wetland Centre building by the entrance',p:[284,207],range:35};
const STAGE={id:'bakau-stage',name:'Bakau Stage',where:'the amphitheatre beside the Learning Centre, where the boardwalk path starts',p:[262,180],range:30};

/* prize points: worked out again by the database, which has the final word */
const TIERPTS={Common:100,Uncommon:300,Rare:1000,'Always there':20},LVLX=[0,1,1.5,2,3,5];
const animalPts=(id,lvl)=>Math.round((TIERPTS[byId[id].tier]||0)*LVLX[lvl||1]);
const PRIZES=[{id:'card',n:'Animal card',cost:10000},{id:'notebook',n:'Notebook',cost:15000},{id:'bottle',n:'Water bottle',cost:20000},{id:'plushie',n:'Plushie',cost:30000}];
/* check-in places on the boardwalk, from the OpenStreetMap map: 200 points each, once a day.
   Names follow the site itself (Nono): the hut beside the Bird Hide is Hut 6, the one at the junction Hut 5. The ids stay as stored in Supabase. */
const HUTS=[['hut2','Hut 2',[125,66]],['hut3','Hut 3',[65,14]],['hut4','Hut 4',[-15,-34]],['hut5','Hut 6',[-139,-95]],['hut6','Hut 5',[-80,-123]],['hut7','Hut 7',[-7,-156]],['hut8','Hut 8',[68,-174]],['hut9','Hut 9',[117,-213]],['hut10','Hut 10',[212,-213]],['birdhide','Bird Hide',[-185,-57]]].map(([id,n,p])=>({id,n,p}));
const HUTPTS=200,DAYCAP=5000;
window.WG={TIERPTS,LVLX,animalPts,PRIZES,HUTS,HUTPTS,DAYCAP,TYPE,LEARN,STATS,TIERM,statFor,STAGE,SP,byId,WQ,QZ,QH,WQH,TIERQ,RANKS,BADGES,HAB,TIMES,SOURCES,rankFor,nextRank,badgeEarned,score};
})();
