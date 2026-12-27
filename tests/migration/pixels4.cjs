// Diagnostics supplement the historical >16 channel comparator. Measure
// every changed pixel, including those rounded to zero by the percentage.
module.exports = function pixels(x,y,count) {
  let any=0, over=0, peak=0, left=x.width, right=-1, top=x.height, bottom=-1
  for (let i=0;i<x.data.length;i+=4){
    const delta=Math.max(Math.abs(x.data[i]-y.data[i]),Math.abs(x.data[i+1]-y.data[i+1]),
      Math.abs(x.data[i+2]-y.data[i+2]))
    if(!delta)continue
    any++
    peak=Math.max(peak,delta)
    if(delta<=16)continue
    over++
    const col=(i/4)%x.width, row=Math.floor(i/4/x.width)
    left=Math.min(left,col)
    top=Math.min(top,row)
    right=Math.max(right,col)
    bottom=Math.max(bottom,row)
  }
  require('node:assert/strict').equal(over,count)
  return {changed:any,over,peak,box:over?[left,top,right,bottom]:null}
}
