/* 仅绘制月报单列的 25 个外国客源国，坐标为国别示意点。 */
(() => {
  'use strict';
  const root = document.getElementById('world');
  const { d3, LAND, PLACES, TOUR } = window;
  if (!root || !d3 || !LAND || !PLACES || !TOUR) return;
  // 完整年度使用 12 月报累计，末年按 10 月报累计展示并单独做同期比较。
  const records = {...TOUR.annual, 2026:TOUR.ytd[2026]};
  const years = Object.keys(records).map(Number).sort((a,b) => a-b);
  const months = y => y===2026 ? '1—10 月' : '1—12 月';
  const period = y => y+' 年 '+months(y);
  const names = TOUR.groups.countries.filter(n => PLACES[n]);
  const first = years[0], last = years[years.length-1];
  const commas = n => n.toLocaleString('zh-CN');
  const icon = path => '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const arrow = icon('M6 9l6 6 6-6');
  const options = list => list.map(v => '<option>'+v+'</option>').join('');
  const yearList = years.map(y => '<button type="button" data-yr="'+y+'" aria-label="'+period(y)+'">'+y+'</button>').join('');
  root.classList.add('bjw');
  root.innerHTML = '<div class="bjw-period">'+
    '<button class="bjw-start" type="button"><span></span></button>'+
    '<div class="bjw-line" role="group" aria-label="选择年份">'+yearList+'</div>'+
    '<div class="bjw-short"><button type="button" class="bjw-prev" aria-label="上一年">'+icon('M15 5l-7 7 7 7')+'</button>'+
    '<label class="bjw-choice"><select aria-label="选择统计年份">'+options(years)+'</select>年'+arrow+'</label>'+
    '<button type="button" class="bjw-next" aria-label="下一年">'+icon('M9 5l7 7-7 7')+'</button></div>'+
    '<span class="bjw-cut"></span></div>'+
    '<div class="bjw-readout">'+
      '<label class="bjw-field"><span>外国客源国</span><span class="bjw-choice"><select aria-label="选择外国客源国">'+options(names)+'</select>'+arrow+'</span></label>'+
      '<div><span>来京人次</span><strong class="bjw-count"></strong></div>'+
      '<div><span>单列国家排名</span><strong class="bjw-rank"></strong></div>'+
      '<div><span class="bjw-compare"></span><strong class="bjw-rate"></strong></div>'+
      '<div class="bjw-scope"><span></span><small></small></div></div>'+
    '<div class="bjw-stage"><svg class="bjw-chart" role="group" aria-label="北京入境旅游客源国气泡地图，点选气泡或使用方向键切换客源国"></svg>'+
    '<div class="bjw-tools" role="group" aria-label="地图视角">'+
       '<button type="button" class="bjw-plus" aria-label="放大地图" title="以选中国家为中心放大">'+icon('M4 12h16M12 4v16')+'</button>'+
       '<button type="button" class="bjw-minus" aria-label="缩小地图" title="缩小">'+icon('M4 12h16')+'</button>'+
       '<button type="button" class="bjw-home" aria-label="重置地图" title="回到世界地图">'+icon('M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5')+'</button></div>'+
    '<div class="bjw-tip" hidden></div></div>'+
    '<div class="bjw-key"><span class="bjw-size"></span><span><i></i>所选客源国</span><span><i></i>北京</span>'+
    '<span class="bjw-caption">曲线表示客源联系，不代表实际航线。</span></div>'+
    '<div class="bjw-areas"><div><b>港澳台地区</b><small></small></div>'+
      TOUR.groups.regions.map(name => '<div><span>'+name+'</span><b></b></div>').join('')+'</div>'+
    '<div class="bjw-notes"><span>气泡面积表示来京人次，密集处略作移位。</span>'+
    '<span>2015—2025 年为全年，2026 年仅计 1—10 月。</span></div>'+
    '<span class="bjw-sr" role="status" aria-live="polite"></span>';

  const get = key => root.querySelector('.bjw-'+key);
  let year = last, country = '俄罗斯', timer = 0;
  const data = () => records[year];
  const countryMenu = get('field').querySelector('select');
  const yearMenu = get('short').querySelector('select');
  const yearButtons = [...get('line').querySelectorAll('button')];
  const areaNumbers = [...get('areas').querySelectorAll(':scope > div + div b')];
  const tip = get('tip'), stage = get('stage');
  const svg = d3.select(get('chart'));
  const W=1140, H=524, beijing=[116.4074,39.9042], max=900000;
  const project = d3.geoNaturalEarth1().rotate([-10,0]).fitWidth(W,{type:'Sphere'});
  const path = d3.geoPath(project);
  const geography = svg.append('g').attr('class','bjw-geo');
  const grid = d3.geoGraticule().step([30,20]).extent([[-180,-60],[180,80]]);
  geography.append('path').attr('class','bjw-land').attr('d',path(LAND));
  geography.append('path').attr('class','bjw-grid').attr('d',path(grid()));
  const route = svg.append('g').attr('class','bjw-route');
  route.append('path'); route.append('path').attr('pathLength',100);
  const glint=route.append('circle').attr('r',2.6).append('animateMotion')
    .attr('dur','3.2s').attr('repeatCount','indefinite');
  const bubbleLayer=svg.append('g');
  const city = svg.append('g').attr('class','bjw-city');
  city.append('circle'); city.append('circle');
  const labelLayer=svg.append('g').attr('class','bjw-labels');
  const maxByName = new Map(names.map(n=>[n, d3.max(years,y=>records[y][n])]));
  const nodes = names.map(name=>({name, anchor:project(PLACES[name])}));
  const capital = {name:'北京',anchor:project(beijing),fixed:true};
  let width=0, height=0, size, view=d3.zoomIdentity, zoomScale, layoutScale;
  const mark = bubbleLayer.selectAll('g').data(nodes).join('g')
    .attr('class','bjw-bubble').attr('role','button')
    .on('mouseenter', (e,n) => { if(!e.buttons) showTip(n); })
    .on('mouseleave', hideTip)
    .on('click',(e,n) => { if(!e.defaultPrevented) choose(n.name); })
    .on('keydown',(e,n)=>{
      const delta={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
      if (!delta && !['Enter',' '].includes(e.key)) return;
      e.preventDefault();
      choose(delta?names[(names.indexOf(n.name)+names.length+delta)%names.length]:n.name);
      mark.filter(item=>item.name===country).node().focus({preventScroll:true});
    });
  mark.append('line');
  mark.append('circle').attr('class','bjw-symbol');
  mark.append('circle').attr('class','bjw-ring');
  mark.append('circle').attr('class','bjw-hit');

  function showTip(n){
    tip.textContent=n.name+'　'+period(year)+'　'+commas(data()[n.name])+' 人次';
    tip.hidden=false;
    tip.style.left=Math.max(4,Math.min(width-tip.offsetWidth-4,n.cx-tip.offsetWidth/2))+'px';
    tip.style.top=(n.cy-n.r>tip.offsetHeight+10?n.cy-n.r-tip.offsetHeight-9:n.cy+n.r+9)+'px';
  }
  function hideTip(){tip.hidden=true;}

  // Separate crowded symbols using their maximum radius, keeping positions stable during playback.
  function layout(){
    const k=view.k;
    const xy = a => [a[0]*zoomScale*k, a[1]*zoomScale*k];
    size = v => Math.sqrt(v/max)*Math.min(32,Math.max(13,width*.029))*Math.min(1.3,Math.sqrt(k));
    const points=[...nodes,capital];
    for(const n of points){
      [n.tx,n.ty]=xy(n.anchor);
      n.x=n.tx; n.y=n.ty; n.vx=n.vy=0;
      n.pad=n.fixed ? (width<550?7:11) : Math.max(2.2,size(maxByName.get(n.name)))+(width<620?1:1.9);
      if(n.fixed){n.fx=n.x;n.fy=n.y;}
    }
    d3.forceSimulation(points).stop().randomSource(d3.randomLcg(.26))
      .force('x',d3.forceX(n=>n.tx).strength(.32)).force('y',d3.forceY(n=>n.ty).strength(.32))
      .force('collision',d3.forceCollide(n=>n.pad).iterations(4)).tick(50);
    layoutScale=k;
    get('size').innerHTML=[100000,500000].map(v=>'<span><i style="--bjw-d:'+(size(v)*2)+'px"></i>'+(v/10000)+' 万</span>').join('')+' 人次';
  }

  function paint(){
    if(!width) return;
    if(layoutScale!==view.k) layout();
    const xShift=view.x, yShift=view.y+(height-H*zoomScale)*view.k/2;
    geography.attr('transform','translate('+xShift+','+yShift+') scale('+(view.k*zoomScale)+')');
    for(const n of [...nodes,capital]) {
      n.cx=n.x+xShift; n.cy=n.y+yShift;
      n.r=n.fixed? (width<520?5:7):size(data()[n.name]);
    }
    mark.attr('transform',n=>'translate('+n.cx+','+n.cy+')')
      .classed('bjw-picked',n=>n.name===country);
    mark.select('line').attr('x2',n=>n.tx-n.x).attr('y2',n=>n.ty-n.y)
      .attr('opacity',n=>Math.hypot(n.tx-n.x,n.ty-n.y)>n.r+2 ? .67 : 0);
    mark.select('.bjw-symbol').attr('r',n=>n.r);
    mark.select('.bjw-hit').attr('r',n=>Math.max(n.r+2,Math.min(n.pad,11),width<520?5:7));
    mark.select('.bjw-ring').attr('r',n=>Math.max(n.r+4,5));
    const a=nodes.find(n=>n.name===country), b=capital;
    const dx=b.cx-a.cx, dy=b.cy-a.cy;
    // The curve depicts a source–destination relationship, not a flight path.
    const bx=(a.cx+b.cx)/2 + (Math.abs(dx)<2*Math.abs(dy) ? (dy>0?1:-1)*Math.min(Math.hypot(dx,dy)*.82,width*.15):0);
    const by=Math.max(-height*.07,Math.min(a.cy,b.cy)-Math.min(height*.39,.45*Math.abs(dx)));
    const curve='M'+a.cx+','+a.cy+' Q'+bx+','+by+' '+b.cx+','+b.cy;
    route.selectAll('path').attr('d',curve);
    glint.attr('path',curve);
    city.attr('transform','translate('+b.cx+','+b.cy+')');
    city.select('circle').attr('r',b.r+3);
    city.select('circle:last-child').attr('r',b.r-1.6);
    labels(a,b,bx,by);
    get('minus').disabled = get('home').disabled = view.k<=1;
    get('plus').disabled = view.k>=4;
    stage.classList.toggle('bjw-enlarged',view.k>1);
  }

  function labels(a,b,bx,by){
    const placed=[], s=width<560?11:width<830?12:13;
    const blocked=[...nodes,b].map(n=>[n.cx,n.cy,Math.max(n.r,3)+3]);
    for(let t=.045;t<1;t+=.025){
      const q=1-t;
      blocked.push([q*q*a.cx+2*q*t*bx+t*t*b.cx,q*q*a.cy+2*q*t*by+t*t*b.cy,2.5]);
    }
    const overlap=(x,y,w,h)=>{
      if(x<3||y<3||x+w>width-3||y+h>height-3||(x<122&&y+h>height-44))return true;
      if(placed.some(l=>l.x<x+w+5&&l.x+l.w>x-5&&l.y<y+h+3&&l.y+l.h>y-3))return true;
      return blocked.some(([cx,cy,r])=>Math.hypot(Math.max(x-cx,0,cx-x-w),Math.max(y-cy,0,cy-y-h))<r);
    };
    const extras=['美国','澳大利亚','俄罗斯','印度','英国','新西兰','日本','加拿大','新加坡','西班牙'];
    const priority=[a,b,...extras.filter(v=>v!==country).map(v=>nodes.find(n=>n.name===v))];
    for(const n of priority){
      if(!n || n.cx<0 || n.cx>width || n.cy<0 || n.cy>height)continue;
      const main=n===a||n===b;
      if(!main && placed.length>=(width<600?4:width<880?8:11))break;
      const font=main?s+2:s, w=n.name.length*font, h=font+2, r=Math.max(n.r,3)+(main?8:6);
      const positions=n===b ? [[1,-1],[0,-1],[-1,0],[1,0],[1,1],[-1,-1],[0,1],[-1,1]] :
        [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]];
      let found=false;
      for(const step of (main?[0,10,21,33,46]:[0])){
        for (const [u,v] of positions){
          const dist=(r+step)/(u&&v?1.41:1);
          const x=n.cx+u*dist+(u-1)*w/2, y=n.cy+v*dist+(v-1)*h/2;
          if(overlap(x,y,w,h))continue;
          placed.push({n,x,y,w,h,font,lead:step>0});
          found=true;break;
        }
        if(found)break;
      }
    }
    const g=labelLayer.selectAll('g').data(placed,l=>l.n.name).join(enter=>{
      const group=enter.append('g');
      group.append('line'); group.append('text');return group;
    });
    g.attr('class',l=>l.n===a?'bjw-source':l.n===b?'bjw-dest':'');
    g.select('line').attr('x1',l=>l.n.cx).attr('y1',l=>l.n.cy)
      .attr('x2',l=>l.x+l.w/2).attr('y2',l=>l.y+l.h/2).attr('opacity',l=>l.lead ? .7 : 0);
    g.select('text').attr('x',l=>l.x+l.w/2).attr('y',l=>l.y+l.h*.795)
      .style('font-size',l=>l.font+'px').text(l=>l.n.name);
  }

  function sync(){
    const current=data(), n=current[country], rank=1+names.filter(c=>current[c]>n).length;
    const prev=(year===2026 ? TOUR.ytd : TOUR.annual)[year-1]?.[country];
    const pct=prev?(n/prev-1)*100:null;
    const comparable=year!==2024&&pct!==null;
    const rate=comparable ? (pct>0?'+':'')+pct.toFixed(1)+'%' : (year===2024?'口径调整':'无上年数据');
    hideTip();
    countryMenu.value=country; yearMenu.value=String(year);
    get('prev').disabled = year===first; get('next').disabled = year===last;
    yearButtons.forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.yr)===year));
    get('cut').textContent=months(year);
    get('cut').classList.toggle('bjw-partial',year===2026);
    get('scope').firstElementChild.textContent=period(year);
    get('scope').lastElementChild.textContent=year<2024?'仅统计过夜游客':'含过夜与一日游游客';
    get('count').textContent=commas(n);
    get('rank').innerHTML=rank+' <small>/ '+names.length+'</small>';
    const compare=year===2026?'较 2025 年 1—10 月':'较上年全年';
    get('compare').textContent=compare;
    get('rate').textContent=rate;
    get('rate').classList.toggle('bjw-na',!comparable);
    get('areas').querySelector('small').textContent=period(year)+'，单位为人次';
    areaNumbers.forEach((el,i)=>el.textContent=commas(current[TOUR.groups.regions[i]]));
    get('sr').textContent=period(year)+'，'+country+'来京 '+commas(n)+' 人次，单列客源国中排名第 '+rank+'，'+(comparable?compare:'')+rate;
    mark.attr('aria-label',item=>item.name+' '+commas(current[item.name])+' 人次')
      .attr('aria-pressed',item=>item.name===country)
      .attr('tabindex',item=>item.name===country?0:-1);
    paint();
  }

  // A dropdown provides an equivalent keyboard target for every point, including very small symbols.
  function choose(name){
    stop();
    country=name;
    if(view.k>1) focusAt(view.k);
    sync();
  }
  function setYear(next){year=next;sync();}
  function stop(){
    clearInterval(timer); timer=0;get('start').innerHTML='<span class="bjw-play"></span>播放';
    get('start').setAttribute('aria-label','播放历年变化');
  }
  function play(){
    if(timer){stop();return;}
    get('start').innerHTML='<span class="bjw-pause"></span>暂停';
    get('start').setAttribute('aria-label','暂停播放');
    if(year===last)setYear(first);
    timer=window.setInterval(()=>{
      if(year<last)setYear(year+1);
      if(year===last)stop();
    },1800);
  }
  get('start').addEventListener('click',play);
  yearButtons.forEach(el => el.addEventListener('click',()=>{stop();setYear(Number(el.dataset.yr));}));
  yearMenu.addEventListener('change',()=>{stop();setYear(Number(yearMenu.value));});
  get('prev').addEventListener('click',()=>{stop();if(year>first)setYear(year-1);});
  get('next').addEventListener('click',()=>{stop();if(year<last)setYear(year+1);});
  countryMenu.addEventListener('change',()=>choose(countryMenu.value));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

  // Zoom is opt-in. Scrolling over the map never hijacks a normal page scroll.
  const zoom=d3.zoom().scaleExtent([1,4])
    .filter(e=>view.k>1 && e.type!=='wheel' && e.type!=='dblclick' && !e.button)
    .on('zoom',e=>{hideTip();view=e.transform;paint();});
  svg.call(zoom).on('dblclick.zoom',null).on('wheel.zoom',null);
  function focusAt(k){
    k=Math.max(1,Math.min(4,k));
    const a=project(PLACES[country]);
    const focus=[a[0]*zoomScale,a[1]*zoomScale+(height-H*zoomScale)/2];
    const pos=focus.map((v,i)=>{
      const len=i?height:width;
      return Math.min(0,Math.max(len*(1-k),len/2-v*k));
    });
    svg.call(zoom.transform,d3.zoomIdentity.translate(...pos).scale(k));
  }
  get('plus').addEventListener('click',()=>focusAt(view.k*2));
  get('minus').addEventListener('click',()=>focusAt(view.k/2));
  get('home').addEventListener('click',()=>focusAt(1));
  function resize(){
    const next=stage.clientWidth;
    if(!next || next===width)return;
    width=next;height=Math.max(198,Math.round(width*H/W));
    zoomScale=width/W;layoutScale=0;
    zoom.extent([[0,0],[width,height]]).translateExtent([[0,0],[width,height]]);
    svg.attr('viewBox','0 0 '+width+' '+height).attr('width',width).attr('height',height);
    focusAt(1);
  }
  stop();sync();resize();
  new ResizeObserver(resize).observe(stage);
})();
