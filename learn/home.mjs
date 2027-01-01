// Preserve published example links from the former Playground-at-root route.
const current=new URL(location.href);
if(current.searchParams.has('example')||current.hash==='#playground'){
 const target=new URL('./playground.html',current);target.search=current.search;target.hash=current.hash;
 location.replace(target.href);
}
