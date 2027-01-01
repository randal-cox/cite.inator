// Product-owned website choices; the shared kit remains byte-identical upstream.
export function learningSite({version,projects}){
 return {
  kit:'assets/masthead/',name:'cite.inator',tagline:'Every claim. Every source.',mark:'assets/cite-mark.svg',icon:'assets/cite-mark.svg',
  nav:[{href:'',label:'Playground'},{href:'import/',label:'Import'},{href:'guide.html',label:'Guide'},
   {label:'About',items:[{href:'about.html',label:'Summary',note:'References for websites'},{href:'notation.html',label:'Notation',note:'Marker fields and directives'},{href:'host/recipe.html',label:'Editor integration',note:'A working host recipe'}]}],
  cite:{page:'how-to-cite.html'},
  about:[{href:'built-with.html',label:'Built with'},{href:'license.html',label:'License'},{href:'https://github.com/randal-cox/cite.inator',label:'GitHub'}],
  note:`Version ${version}`,
  license:{page:'license.html',text:'assets/LICENSE',say:'Use, modify and share Cite under the MIT license.'},
  uses:{page:'built-with.html',notices:'notices.txt',say:'The projects that make this learning site and its examples work.',projects}
 };
}
