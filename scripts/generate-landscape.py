import random,math
random.seed(17)
r=random.random
print('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 158" preserveAspectRatio="none">
<defs>
<linearGradient id="sky" x2=".1" y2="1"><stop stop-color="#c3c6fb"/><stop offset=".54" stop-color="#ffdfda"/><stop offset=".74" stop-color="#ffe3ba"/></linearGradient>
<linearGradient id="mist"><stop stop-color="#eeecff"/><stop offset=".37" stop-color="#eeecff"/><stop offset=".63" stop-color="#eeecff" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#fff7c6"/><stop offset="1" stop-color="#ffccad" stop-opacity="0"/></radialGradient>
</defs><path fill="url(#sky)" d="M0 0H1100V158H0Z"/>
<ellipse cx="818" cy="78" rx="181" ry="110" fill="url(#glow)"/><circle cx="818" cy="78" r="36" fill="#fffae1"/>''')
for i in range(25):
 x=r()*1100;y=r()*70
 print(f'<path fill="#fff" opacity=".29" d="M{x} {y}q40 -4 61 -2q20 0 50 2Z"/>')
for j,(color,pts) in enumerate([('#e8b3ba',[125,95,70,84,64,87,90,71,53,80,47]),('#c69fc4',[110,91,90,78,92,102,99,88,69,51,49]),('#9484bf',[105,90,104,98,107,116,110,99,92,76,58]),('#7066ac',[110,114,99,111,120,136,132,121,100,88,77]),('#463f83',[140,133,122,121,145,159,157,136,125,109,88]),('#282857',[173,160,150,140,151,172,175,164,145,138,112])]):
 def point(i):
  k=min(i//70,9)
  return pts[k]+(pts[k+1]-pts[k])*(i/70-k)+math.sin(i/12+j)*2+math.sin(i/5)*.8+r()*1.6
 print('<path fill="'+color+'" d="M400 180 '+' '.join('L%d %.1f'%(400+i,point(i)) for i in range(0,701,3))+'V180Z"/>')
 if j>=3:
  for i in range(0,701,4 if j!=5 else 8):
   x=400+i;y=point(i)+4;h=(r()**2+.2)*[0,0,0,9,24,65][j]*(1 if x>985 else .54)
   print(f'<path fill="{color}" transform="translate({x} {y:.1f}) scale({h/100:.2f})" d="M0 -100L-8 -68L-4 -70L-13 -48L-7 -52L-17 -28L-10 -31L-22 0H22L10 -31L17 -28L7 -52L13 -48L4 -70L8 -68Z"/>')
print('<path fill="url(#mist)" d="M0 0H1100V158H0Z"/>')
for x,y,s in [(671,54,.8),(713,39,1),(737,49,.62),(690,65,.5),(906,31,.55)]:
 print(f'<path transform="translate({x} {y}) scale({s})" fill="#514677" d="M-10 -4Q-3 -4 0 0Q4 -6 11 -6Q4 -4 0 3Z"/>')
print('</svg>')
