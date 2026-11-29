'use strict';
const core = require('./chart-core.js');
const {createHash} = require('node:crypto');
function draft(input) {
  const {id,hash,size,rows,pageCount} = input;
  const token = createHash('sha256').update(JSON.stringify([id,hash,size,rows,pageCount])).digest('hex');
  return {...core.draft(input),token};
}
module.exports = {...core,draft};
