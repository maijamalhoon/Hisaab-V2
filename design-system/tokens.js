window.HisaabDesign = (() => {
const TOK={color:{light:{bg:'#F4EFFF',card:'#FFFFFF',ink:'#1B1235',mute:'#5F5486',soft:'#ECE5FF',hero:'#1B1235',get:'#0FBFA8',getT:'#087565',owe:'#FF5C7A',oweT:'#C72E50',mango:'#FFB020',orchid:'#7C4DFF',sky:'#2DA8FF',orange:'#FF8A3D',onToast:'#FFB020'},dark:{bg:'#120A24',card:'#1F1440',ink:'#F6F1FF',mute:'#A79CC9',soft:'#2D1F58',hero:'#2B1B5E',getT:'#19D3BC',oweT:'#FF7A93',onToast:'#5B2FD6'}},
radius:{xs:12,sm:16,md:22,lg:28,xl:36,pill:999},space:[4,8,12,16,20,24,32,40],
type:{display:{size:44,weight:800,tracking:'-.035em'},h1:{size:28,weight:800,tracking:'-.03em'},h2:{size:20,weight:700,tracking:'-.02em'},body:{size:16,weight:500,tracking:'0'},small:{size:13,weight:500,tracking:'0'}},
shadow:{e1:'0 4px 14px rgba(60,30,140,.10)',e2:'0 12px 32px rgba(70,40,160,.14)',e3:'0 20px 50px rgba(40,20,100,.28)'},
motion:{dur:{fast:150,base:280,slow:600,hero:1100},ease:{spring:'cubic-bezier(.3,1.6,.5,1)',out:'cubic-bezier(.2,.8,.2,1)',inout:'cubic-bezier(.4,0,.2,1)'}}};
const I={cash:'<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.500"/>',bank:'<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',wallet:'<path d="M4 8h14a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 8l11-3v3M16 14h.01"/>',swap:'<path d="M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4"/>',other:'<circle cx="6" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="18" cy="12" r="1.500"/>',plus:'<path d="M12 5v14M5 12h14"/>',back:'<path d="M15 5l-7 7 7 7"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',up:'<path d="M7 17L17 7M9 7h8v8"/>',down:'<path d="M17 7L7 17M15 17H7V9"/>',dice:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.6"/>',bell:'<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20.5a2 2 0 004 0"/>',gear:'<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.200"/><circle cx="8.500" cy="17" r="2.200"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',share:'<path d="M12 4v11M8 8l4-4 4 4M5 14v5h14v-5"/>',people:'<circle cx="9" cy="8" r="3.200"/><path d="M3 19c.6-3.300 3-5 6-5s5.400 1.700 6 5"/><circle cx="17" cy="9" r="2.400"/><path d="M17 14c2.300.2 3.600 1.700 4 4"/>'};
const ic=(n,s=22)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
// Additive semantic roles for the redesign. Existing prototype roles stay compatible.
Object.assign(TOK.color.light,{canvas:'#F8F7FB',line:'#E7E3EE',accentSoft:'#EFEAF9',mintSoft:'#E7F6F1',roseSoft:'#FCECF0',danger:'#B5243D',onHero:'#FFFFFF',heroMuted:'#D1C7E6',heroSurface:'#35254C',onPrimary:'#FFFFFF',onMango:'#1B1235',overlay:'rgba(19,12,34,.42)'});
Object.assign(TOK.color.dark,{canvas:'#151020',line:'#382E49',accentSoft:'#332744',mintSoft:'#183C34',roseSoft:'#442531',danger:'#FFA0AE',onHero:'#FFFFFF',heroMuted:'#D1C7E6',heroSurface:'#493269',onPrimary:'#1B1235',onMango:'#1B1235',overlay:'rgba(5,3,10,.7)'});
Object.assign(I,{home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',chart:'<path d="M4 20h17M7 16v-5M12 16V5M17 16V8"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',moon:'<path d="M20 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>',arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',cloud:'<path d="M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11Z"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',calendar:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4M4 11h16"/>',chevron:'<path d="m9 5 7 7-7 7"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'});
Object.assign(TOK.radius,{control:12,panel:24,hero:28,small:8});
Object.assign(TOK.color.light,{accentInk:'#6231D6',oweT:'#B82648'});
Object.assign(TOK.color.dark,{accentInk:'#B99FFF'});
Object.assign(I,{sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8a6 6 0 0 1 0 8M18 4a11 11 0 0 1 0 16"/>',muted:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6M22 9l-6 6"/>',vibrate:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="m3 7-1 3 1 4-1 3m19-10 1 3-1 4 1 3M11 18h2"/>'});
Object.assign(TOK.type,{screen:{size:32,weight:700,tracking:'-.035em'},amount:{size:38,weight:650,tracking:'-.04em'}});
// Playground scene, pocket colours and category pictures.
Object.assign(TOK.color.light,{skyDay:'#7C4DFF',skyNight:'#2B1B5E',hill:'#1B1235',beam:'#FFFFFF',pink:'#F577D0'});
Object.assign(I,{food:'<path d="M3 11h18a9 9 0 0 1-5 8v1H8v-1a9 9 0 0 1-5-8ZM9 7.500c0-1.700 1-1.700 1-3.500M14 7.500c0-1.700 1-1.700 1-3.500"/>',bag:'<path d="M5 8h14l1 12H4zM9 11V7a3 3 0 0 1 6 0v4"/>',heart:'<path d="M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.500C20 15 12 20 12 20Z"/>',bus:'<path d="M5 5h14a1 1 0 0 1 1 1v11H4V6a1 1 0 0 1 1-1ZM4 12h16M12 5v7M7 17v2M17 17v2M7.500 14.700h.01M16.500 14.700h.01"/>',bolt:'<path d="M13 3 5 13.500h6L10 21l9-11h-6.500z"/>',flag:'<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>'});
function cssVariables(theme='light'){
const palette={...TOK.color.light,...TOK.color[theme]};
return [...Object.entries(palette).map(([key,value])=>`--${key}:${value}`),
...Object.entries(TOK.radius).map(([key,value])=>`--r-${key}:${value}px`),
...TOK.space.map((value,index)=>`--space-${index+1}:${value}px`),
...Object.entries(TOK.type).flatMap(([key,value])=>[`--type-${key}-size:${value.size}px`,`--type-${key}-weight:${value.weight}`,`--type-${key}-tracking:${value.tracking}`]),
...Object.entries(TOK.shadow).map(([key,value])=>`--${key}:${value}`),
...Object.entries(TOK.motion.dur).map(([key,value])=>`--d-${key}:${value}ms`),
...Object.entries(TOK.motion.ease).map(([key,value])=>`--ease-${key}:${value}`)].join(';')
}
return { TOK, I, ic, cssVariables };
})();
