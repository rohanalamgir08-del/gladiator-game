/* Small pixel pictures of skills, attributes and techniques, 12 by 12. One letter is one colour. */
const IconArt=(()=>{
'use strict';
const C={a:'#fff3d6',b:'#d9bfae',c:'#8a6a58',g:'#f0b545',o:'#a8641c',r:'#d9503a',d:'#7d1f22',s:'#cfdbe4',m:'#8ea1b3',k:'#4d5c6e',w:'#93c7ea',n:'#8fd495',l:'#7a4a2c'};
const P={
sword:['..........ss','.........sam','........sam.','.......sam..','......sam...','.....sam....','.g..sam.....','..gsam......','..ogm.......','.lgog.......','ll...g......','l...........'],
shield:['.gggggggggg.','grrrrrrrrrrg','grrrrggrrrrg','grrrrggrrrrg','grrggaaggrrg','grrggaaggrrg','grrrrggrrrrg','grrrrggrrrrg','.grrrrrrrrg.','.ogrrrrrrgo.','..ogrrrrgo..','....oggo....'],
polearm:['.s...s...s..','.s...s...s..','.sm..s..ms..','..s..s..s...','..smmsmms...','....msm.....','.....g......','.....l......','.....l......','.....l......','.....l......','.....l......'],
dual:['s..........s','as........sa','mas......sam','.mas....sam.','..mas..sam..','...mas.am...','....ma......','...sammas...','.gsam..masg.','..go....og..','.lgog..gogl.','ll........ll'],
net:['.cbcbbcbbcb.','c..c..c..c.c','b..b..b..b.b','cbcbbcbbcbbc','b..b..b..b.b','c..c..c..c.c','cbbcbbcbbcbc','.b.b..b..bb.','.c.c..c..cc.','..bcbbcbcb..','...k.kk.k...','...k.kk.k...'],
armor:['.ss......ss.','sasm....sasm','sasssmmsssmm','.smssssssmk.','.smsaasaamk.','.ssmssmssmk.','..smmsmmmk..','..ssasaamk..','..smmsmmmk..','..rlrlrlrl..','..rlrlrlrl..','..r.r.r.r...'],
footwork:['....bbb.....','....lbl.....','....bbb.....','....lbl.....','....bbb.....','....lbbb....','....bblbbb..','...lbbblbbbb','..llllllllll','............','.w.ww..www..','............'],
defense:['....ssss....','...sasssm...','..sassssmm..','..ssssssmm..','..skkkkkkm..','..ssskkssm..','..sssmkssm..','...ssmksm...','...ssmkm....','....sm......','.rrrrrrrrr..','..ddddddd...'],
conditioning:['............','..rr....rr..','.raar..rrrr.','.rarrrrrrrr.','.rrrrrrrrrd.','.rrrrrrrrrd.','..rrrrrrrd..','...rrrrrd...','....rrrd....','.....rd.....','............','............'],
awareness:['............','....bbbb....','..bbaaaabb..','.baaawwaaab.','baaawkkwaaab','baaawkkwaaab','.baaawwaaab.','..bbaaaabb..','....bbbb....','............','............','............'],
control:['...gggggg...','.gg......gg.','.g..bbbb..g.','g..b....b..g','g.b..rr..b.g','g.b.rrrr.b.g','g.b.rrrr.b.g','g.b..rr..b.g','g..b....b..g','.g..bbbb..g.','.gg......gg.','...gggggg...'],
power:['............','..bbbbbbb...','.babababab..','.bababababb.','.bbbbbbbbbb.','.bbbbbbcbbb.','.bbbbbbbcbb.','..bbbbbbbb..','..cbbbbbbc..','...rrrrrr...','...dddddd...','...rrrrrr...'],
speed:['......ggg...','.....ggg....','....ggg.....','...ggg......','..gggggggg..','..aggggggg..','.....ggg....','....ggg.....','....gg......','...gg.......','...g........','............'],
endurance:['......g.....','.....gg.....','....grg..g..','..g.grrg.g..','..ggrrrrgg..','.ggrrrrrrg..','.grrraarrrg.','.grraaaarrg.','.grraaaarrg.','..grraarrg..','...gggggg...','............'],
resilience:['bbbcbbbcbbbc','bbbcbbbcbbbc','cccccccccccc','bcbbbcbbbcbb','bcbbbcbbbcbb','cccccccccccc','bbbcbbbcbbbc','bbbcbbbcbbbc','cccccccccccc','bcbbbcbbbcbb','bcbbbcbbbcbb','cccccccccccc'],
strength:['............','............','.mm......mm.','.ss......ss.','sssm....sssm','sssmbbbbsssm','sssmccccsssm','sssm....sssm','.ss......ss.','.mm......mm.','............','............'],
dexterity:['...rrrrrr...','..raaaaaar..','.raarrrraar.','raarraarraar','rarraaaarrar','rararggrarar','rararggrarar','rarraaaarrar','raarraarraar','.raarrrraar.','..raaaaaar..','...rrrrrr...'],
iq:['............','.bbbbbbbbbb.','.oaaaaaaaao.','..acccccca..','..aaaaaaaa..','..accccaaa..','..aaaaaaaa..','..acccccca..','..aaaaaaaa..','.oaaarraaao.','.bbbbddbbbb.','............'],
counter:['............','...gggggg...','..gggggggg..','.gg......gg.','.gg......gg.','g.......gggg','.........gg.','ss..........','.sss....mm..','...sssmmm...','.....mm.....','............'],
tire:['.....w......','.....w......','....www.....','....www.....','...wwwww....','..wwwwwww...','.wwawwwwww..','.wwawwwwww..','.wwaawwwww..','..wwwwwww...','...wwwww....','............'],
fall:['............','...........r','.........rrr','..........r.','.bb.........','.bb..bb.....','....bbbb.bb.','bbbbbbbbbbbb','cccccccccccc','............','.o..oo..o.o.','............'],
crown:['............','.g...gg...g.','.gg..gg..gg.','.ggg.gg.ggg.','.gggggggggg.','.gagggggggg.','.ggrggwwgrg.','.gggggggggg.','.oooooooooo.','............','............','............'],
cup:['.gggggggggg.','gggaggggggog','g.gaggggog.g','g.gaggggog.g','.ggaggggogg.','...gagggo...','....gggo....','.....go.....','.....go.....','....gggo....','...gggggo...','...oooooo...'],
banner:['.cccccccccc.','..rrrrrrrr..','..rrrggrrr..','..rrggggrr..','..rrrggrrr..','..rrrggrrr..','..rrggggrr..','..rrrrrrrr..','..rrrrrrrr..','..rrr..rrr..','..rr....rr..','..r......r..'],
scroll:['............','.bbbbbbbbb..','.oaaaaaaaab.','..aaaaaaaa..','..acccccaa..','..aaaaaaaa..','..acccccca..','..aaaaaaaa..','..accccaaa..','..aaaaaaaao.','..bbbbbbbbb.','............'],
heal:['............','....rrrr....','....rrrr....','....rrrr....','.rrrrrrrrrr.','.raarrrrrrr.','.rrrrrrrrrr.','.rrrrrrrrrr.','....rrrr....','....rrrr....','....rrrr....','............'],
palm:['.......nn...','..nn..n.nnn.','.nnnnnn...nn','.n..nnnnnn..','...nnnn.nnn.','..nnnnnn..n.','..n.nnnnnn..','....nnn..nn.','...lnn......','..ll........','.ll.........','ll..........'],
rudis:['..........bl','.........bol','........bol.','.......bol..','......bol...','.....bol....','.l..bol.....','..lbol......','..oll.......','.lool.......','ll..l.......','l...........'],
body:['....bbbb....','....bbbb....','.....bb.....','..bbbbbbbb..','.bbbbbbbbbb.','.bb.bbbb.bb.','.bb.cbbc.bb.','.bb.bccb.bb.','....bbbb....','...rrrrrr...','...rr..rr...','...bb..bb...'],
badge:['...gggggg...','..gaaaaaag..','.gaaaaaaaag.','gaarrarrraag','gararararaag','gaarrarraaag','gaaararrraag','gaarraaaraag','.gaaaarraag.','..gaaaaaag..','..rggggggr..','..rr....rr..'],
sprout:['............','.nnn........','.nnnn...nnn.','..nnnn.nnnn.','...nnn.nnn..','.....nnn....','.....nn.....','.....nn.....','.....nn.....','...lllll....','..lllllll...','.ooooooooo..'],
star:['.....gg.....','.....gg.....','....gggg....','....gagg....','gggggaggggggg'.slice(0,12),'.ggaaggggg..','..gggggggo..','...ggggoo...','..gggggggo..','..ggg..ggo..','.ggo....ogg.','.o........o.'],
ladder:['.......g....','......ggg...','.....ggggg..','.......g....','.......g....','........rrr.','........rrr.','....rrr.rrr.','....rrr.rrr.','rrr.rrr.rrr.','rrr.rrr.rrr.','dddddddddddd'],
crowd:['.b........b.','.b..bbb...b.','.b..bbb...b.','.b...b....b.','.rrrrrrrrrr.','....rrr.....','.bb.rrr..bb.','.bb.rrr..bb.','wwwwrrrnnnn.','wwwwwrnnnnn.','wwwwwdnnnnn.','wwwwwdnnnnn.'],
arena:['............','.r...r....r.','.bbbbbbbbbb.','bbbbbbbbbbbb','bkbbkbbkbbkb','bkbbkbbkbbkb','cccccccccccc','bbbbbbbbbbbb','bkkbbkkbbkkb','bkkbbkkbbkkb','bkkbbkkbbkkb','cccccccccccc'],
purse:['....l..l....','.....ll.....','....gggg....','....llll....','...llllll...','..lloolllll.','.lloollllll.','.llolllllll.','.llllllllll.','.lllllllllc.','..llllllcc..','............'],
coins:['............','......gggg..','.....gagggo.','.....gggggo.','.ggggogggo..','gagggooooo..','gggggogagggo','.oooo.gggggo','.gggggoooo..','gaggggo.....','gggggoo.....','.ooooo......'],
chest:['............','..llllllll..','.llllllllll.','lolllllllloo','gggggggggggg','lllllkklllll','lllllggLllll'.replace('L','l'),'gggggggggggg','lollllllllol','lollllllllol','oooooooooooo','............'],
sun:['.....g......','.g...g...g..','..g.....g...','....ggg.....','...ggggg....','gg.gaggg.gg.','...ggggg....','rrrrrrrrrrrr','.dddddddddd.','............','..rrrrrrrr..','............'],
lock:['...bbbbbb...','..bb....bb..','..bb....bb..','..bb....bb..','.gggggggggg.','.gggggggggg.','.ggggkkgggg.','.ggggkkgggg.','.gggggkgggg.','.gggggkgggg.','.oooooooooo.','............']
};
const memo={};
const html=(k,size=36,cls='')=>{const u=memo[k]??='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">'+(P[k]||P.sword).map((r,y)=>[...r].map((c,x)=>C[c]?'<rect x="'+x+'" y="'+y+'" width="1.02" height="1.02" fill="'+C[c]+'"/>':'').join('')).join('')+'</svg>');
return '<i class="icon '+cls+'" style="width:'+size+'px;height:'+size+'px;background-image:url(\''+u.replace(/'/g,'%27')+'\')" aria-hidden="true"></i>';};
return {html,P};
})();
