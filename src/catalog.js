// The searchable database: facts that don't change, plus sky positions.
import SKY from './skydata.json';
const P=(id,name,kind,d,o)=>({id,name,kind,d,...o});
export const SOLAR=[
P('Sun','Sun','Star','The star at the center of our solar system. It holds more than 99% of all the mass here.',{r:695700,f:{Width:'865,000 mi',Surface:'About 10,000 °F'}}),
P('Mercury','Mercury','Planet','The smallest planet and the closest to the Sun. With almost no air, it swings from 800 °F by day to −290 °F at night.',{r:2439.7,f:{Width:'3,032 mi','Its year':'88 Earth days','Sunrise to sunrise':'176 Earth days'}}),
P('Venus','Venus','Planet','The hottest planet, about 870 °F under thick clouds. It spins backwards, and it is the brightest planet in our sky.',{r:6051.8,f:{Width:'7,521 mi','Its year':'225 Earth days','Sunrise to sunrise':'117 Earth days'}}),
P('Earth','Earth','Planet','Home, and the only place we know of with life.',{r:6378.1,f:{Width:'7,918 mi','Its year':'365.25 days'}}),
P('Moon','Moon','Moon','Earth’s only natural satellite. The same side always faces us. Twelve people walked on it between 1969 and 1972.',{r:1737.4,of:'Earth',f:{Width:'2,159 mi','One orbit':'27.3 days'}}),
P('Mars','Mars','Planet','A cold desert world with the tallest known volcano in the solar system, Olympus Mons. Zoom in to see where the rovers are.',{r:3389.5,f:{Width:'4,212 mi','Its year':'687 Earth days','Its day':'24 h 37 min'}}),
P('Jupiter','Jupiter','Planet','The largest planet, wide enough to fit 11 Earths across. Its Great Red Spot is a storm bigger than Earth.',{r:69911,f:{Width:'86,881 mi','Its year':'11.9 Earth years','Its day':'9 h 56 min'}}),
P('Io','Io','Moon','The most volcanic world known, squeezed and heated by Jupiter’s gravity.',{r:1821.5,of:'Jupiter',f:{Width:'2,264 mi','One orbit':'1.8 days'}}),
P('Europa','Europa','Moon','An icy shell that very likely hides a salty ocean with more water than all of Earth’s.',{r:1560.8,of:'Jupiter',f:{Width:'1,940 mi','One orbit':'3.6 days'}}),
P('Ganymede','Ganymede','Moon','The largest moon in the solar system, bigger than Mercury.',{r:2631.2,of:'Jupiter',f:{Width:'3,270 mi','One orbit':'7.2 days'}}),
P('Callisto','Callisto','Moon','One of the most heavily cratered objects in the solar system.',{r:2410.3,of:'Jupiter',f:{Width:'2,995 mi','One orbit':'16.7 days'}}),
P('Saturn','Saturn','Planet','Famous for its rings, which are made mostly of water ice. They stretch about 175,000 miles across but are often only tens of feet thick.',{r:58232,f:{Width:'72,367 mi','Its year':'29.4 Earth years','Its day':'10 h 42 min'}}),
P('Uranus','Uranus','Planet','An ice giant tipped on its side, so each pole gets decades of sunlight and then decades of dark. Only Voyager 2 has visited.',{r:25362,f:{Width:'31,518 mi','Its year':'84 Earth years','Its day':'17 h 14 min'}}),
P('Neptune','Neptune','Planet','The farthest planet, with the fastest winds measured in the solar system. Only Voyager 2 has visited.',{r:24622,f:{Width:'30,599 mi','Its year':'165 Earth years','Its day':'16 h 6 min'}}),
P('Pluto','Pluto','Dwarf planet','A dwarf planet with a heart-shaped plain of nitrogen ice. New Horizons flew past it in July 2015.',{r:1188.3,f:{Width:'1,477 mi','Its year':'248 Earth years','Its day':'6.4 Earth days'}})];
// position (au) and velocity (au/day), Sun-centered ecliptic, from JPL Horizons for 2026-12-26 00:00
export const T0=2461400.5;
export const PROBES=[
P('v1','Voyager 1','Spacecraft','The farthest human-made object. It passed Jupiter and Saturn, then left the Sun’s protective bubble in August 2012. In November 2026 it became the first craft one light-day from Earth. Contact dropped days before that and was restored on December 10. It carries a golden record of Earth’s sounds.',{jpl:'-31',s:[-32.26581,-137.50066,99.48356,-.001194874,-.007861267,.00567794],f:{Launched:'Sep 5, 1977',Status:'Working, as of Dec 2026'}}),
P('v2','Voyager 2','Spacecraft','The only craft to visit all four giant planets, and still the only one to reach Uranus and Neptune. It entered interstellar space in November 2018.',{jpl:'-32',s:[40.09905,-105.92827,-90.26538,.002427758,-.00539436,-.006535246],f:{Launched:'Aug 20, 1977',Status:'Working, as of 2026'}}),
P('nh','New Horizons','Spacecraft','Gave us our first close look at Pluto in 2015, then flew past Arrokoth in 2019, the most distant object ever explored up close.',{jpl:'-98',s:[21.11074,-62.89598,2.31492,.003064064,-.007208457,.000283664],f:{Launched:'Jan 19, 2006'}}),
P('p10','Pioneer 10','Spacecraft','The first craft to cross the asteroid belt and reach Jupiter, in 1973. Its last signal arrived in January 2003.',{jpl:'-23',s:[24.13201,140.2617,7.42237,.000708827,.006796126,.000348209],f:{Launched:'Mar 1972',Status:'Silent since 2003'}}),
P('p11','Pioneer 11','Spacecraft','The first craft to fly past Saturn, in 1979. Contact ended in 1995.',{jpl:'-24',s:[29.28754,-111.26989,28.34996,.002331802,-.005829943,.001403795],f:{Launched:'Apr 1973',Status:'Silent since 1995'}})];
export const ROVERS=[
P('perseverance','Perseverance','Mars rover','Searching for signs of ancient life in and around Jezero Crater, and collecting rock samples. In October 2026 it broke the distance record for driving on another world.',{lat:18.4356,lon:77.2327,sol:2072,mi:28.14,live:1,f:{Landed:'Feb 18, 2021',Status:'Driving, as of Dec 2026'}}),
P('curiosity','Curiosity','Mars rover','Climbing Mount Sharp in Gale Crater, reading the rock layers for clues about when Mars was wet.',{lat:-4.8291,lon:137.3897,sol:5109,mi:23.97,live:1,f:{Landed:'Aug 2012',Status:'Driving, as of Dec 2026'}}),
P('opportunity','Opportunity','Mars rover','Built for a 90-day mission, it lasted almost 15 years. A planet-wide dust storm ended it in 2018.',{lat:-1.95,lon:-5.53,mi:28.06,f:{Landed:'Jan 2004',Status:'Last heard from June 2018'}}),
P('spirit','Spirit','Mars rover','Opportunity’s twin, which explored Gusev Crater until it got stuck in soft soil.',{lat:-14.57,lon:175.47,mi:4.8,f:{Landed:'Jan 2004',Status:'Last heard from March 2010'}}),
P('sojourner','Sojourner','Mars rover','The first rover on Mars. It was about the size of a microwave oven.',{lat:19.1,lon:-33.25,f:{Landed:'July 4, 1997','Total driven':'About 330 feet'}}),
P('zhurong','Zhurong','Mars rover','China’s first Mars rover. It went into hibernation in May 2022 and did not wake up.',{lat:25.07,lon:109.93,mi:1.2,f:{Landed:'May 2021',Status:'Asleep since 2022'}})];
const DEEP={snr:'Supernova remnant',gc:'Globular star cluster',oc:'Open star cluster',sfr:'Star-forming nebula',pos:'Star pattern',pn:'Planetary nebula',s:'Spiral galaxy',e:'Elliptical galaxy',rn:'Reflection nebula',i:'Irregular galaxy'};
const conName=Object.fromEntries(SKY.con.map(c=>[c[0],c[2]]));
const need=m=>m<=5?'Just your eyes, somewhere dark':m<=8.5?'Binoculars, somewhere dark':'A telescope';
const bright=SKY.named.slice().sort((a,b)=>a[3]-b[3]);
export const STARS=bright.map(([n,ra,dec,m,c])=>P('star:'+n,n,'Star','',{ra,dec,mag:m,q:n+' star',f:{Brightness:'Magnitude '+m.toFixed(1),Constellation:conName[c]||c,'You need':m<=5?need(m):need(9)}}));
export const CONS=SKY.con.map(([id,en,la,ra,dec])=>{const b=bright.find(s=>s[4]===id.slice(0,3));return P('con:'+id,la,'Constellation',en&&en!==la?`Its name means “${en}”.`:'',{ra,dec,q:la+' constellation',f:{'Brightest named star':b?b[0]:''}})});
export const MESSIER=SKY.mes.map(([n,alt,t,ra,dec,m])=>P('m:'+n,alt?`${alt} (${n})`:n,DEEP[t]||'Deep sky','',{deep:1,ra,dec,mag:m,q:alt||n.replace('M','Messier '),f:{Brightness:'Magnitude '+m,'You need':need(m)}}));
export const ALL=[...SOLAR,...PROBES,...ROVERS,...CONS,...MESSIER,...STARS];
export const FILTERS={'Everything':()=>true,'Planets and moons':o=>/planet|Moon|^Sun/i.test(o.kind+o.id)&&!o.deep||o.id==='Sun','Spacecraft':o=>o.kind==='Spacecraft','Mars rovers':o=>o.kind==='Mars rover','Constellations':o=>o.kind==='Constellation','Stars':o=>o.id.startsWith('star:'),'Galaxies and nebulae':o=>!!o.deep};
export {SKY};
