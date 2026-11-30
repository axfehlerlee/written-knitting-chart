'use strict';
const core = require('./chart-core.js');
const {createHash} = require('node:crypto');
function draft(input) {
  const {id,hash,size,rows,pageCount,startStitches,markers,shortRowMethod,reviews} = input;
  const fields = [id,hash,size,rows,pageCount];
  if(startStitches!=null||markers?.length||(shortRowMethod&&shortRowMethod!=='plain'))fields.push(startStitches??null,markers??[],shortRowMethod??'plain');
  if(reviews?.length)fields.push([...new Set(reviews)].sort());
  const token = createHash('sha256').update(JSON.stringify(fields)).digest('hex');
  return {...core.draft(input),token};
}
module.exports = {...core,draft};
