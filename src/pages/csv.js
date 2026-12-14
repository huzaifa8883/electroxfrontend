// RFC 4180-style CSV, plus tab-separated clipboard tables. Reject malformed imports atomically.
const aliases={title:'name',product_name:'name',product_title:'name',quantity:'stock',qty:'stock',price:'selling_price',sale_price:'selling_price',purchase_price:'cost_price',product_sku:'sku'};
export const skuKey = value => String(value??'').trim().toUpperCase();
export function parseCSV(input) {
 const src=String(input??'').replace(/^\uFEFF/,'');
 if(!src.trim())throw new Error('CSV is empty.');
 const delimiter=src.split(/\r?\n/,1)[0].includes('\t')&&!src.split(/\r?\n/,1)[0].includes(',')?'\t':',';
 const rows=[];let row=[], field='', quoted=false, closed=false;
 const push=()=>{row.push(field);field='';closed=false;};
 const finish=()=>{push();if(row.some(v=>v.trim()!==''))rows.push(row);row=[];};
 for(let i=0;i<src.length;i++){
  const c=src[i];
  if(quoted){if(c==='"'){if(src[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
  if(c===delimiter){push();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&src[i+1]==='\n')i++;finish();continue;}
  if(closed){if(c===' '||c==='\t')continue;throw new Error(`Unexpected character after quoted value in record ${rows.length+1}.`);}
  if(c==='"'){if(field)throw new Error(`Unexpected quote in record ${rows.length+1}.`);quoted=true;}else field+=c;
 }
 if(quoted)throw new Error('Unclosed quoted CSV field.'); if(row.length||field||closed)finish();
 if(rows.length<2)throw new Error('CSV must include a header and at least one product.');
 const headers=rows.shift().map(v=>{const key=v.trim().toLowerCase().replace(/[\s-]+/g,'_');return Object.hasOwn(aliases,key)?aliases[key]:key;});
 if(headers.some(x=>!x||['__proto__','constructor','prototype'].includes(x))||new Set(headers).size!==headers.length)throw new Error('Blank, duplicate or invalid column names.');
 if(!headers.includes('sku'))throw new Error('A SKU column is required.');
 const seen=new Set();
 return rows.map((values,i)=>{if(values.length!==headers.length)throw new Error(`Record ${i+2}: expected ${headers.length} columns, got ${values.length}.`);const obj=Object.fromEntries(headers.map((h,j)=>[h,values[j]]));obj.sku=obj.sku.trim();const key=skuKey(obj.sku);if(!key||seen.has(key))throw new Error(`Record ${i+2}: missing or duplicate SKU ${obj.sku}.`);seen.add(key);
 for(const key of ['stock','min_stock','selling_price','regular_price','cost_price']){if(obj[key]!=null&&obj[key].trim()!==''&&(!Number.isFinite(Number(obj[key]))||Number(obj[key])<0||(['stock','min_stock'].includes(key)&&!Number.isInteger(Number(obj[key])))))throw new Error(`Record ${i+2} (${obj.sku}): invalid ${key}. Use plain non-negative numbers.`);}
 return obj;});
}
export function mergeProducts(base, updates, replace=false){
 const bySku=new Map((replace?[]:base).map(p=>[skuKey(p.sku),p]));
 for(const update of updates){const key=skuKey(update.sku), existing=bySku.get(key);const merged={...existing,...Object.fromEntries(Object.entries(update).filter(([,v])=>v!==''))};if(!String(merged.name??'').trim())throw new Error(`${update.sku}: a product name/title is required for new SKUs.`);bySku.set(key,merged);}
 return [...bySku.values()];
}
const safeCell=value=>{let s=value==null?'':typeof value==='object'?JSON.stringify(value):String(value);if(/^[\s\uFEFF]*[=+\-@\t\r]/.test(s)&&!/^[-+]?\d+(?:\.\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export function toCSV(rows){const headers=[...new Set(rows.flatMap(r=>Object.keys(r)))];return '\uFEFF'+[headers.map(safeCell).join(','),...rows.map(row=>headers.map(h=>safeCell(row[h])).join(','))].join('\r\n');}
export function exportRows(items){return items.map(({product:p,score:s})=>({...p,analysis_family:s.family,analysis_pk_22:s.pk,analysis_global_13:s.global,analysis_search_35:s.demand,analysis_breadth_30:s.breadth,analysis_urgency_10:s.urgency,analysis_buyer_40:s.sellability,analysis_fit_20:s.fit,analysis_margin_5:s.marginPoints,analysis_price_25:s.priceScore,analysis_total_100:s.total,analysis_demand_level:s.demandLevel,analysis_sellability:s.sellabilityStatus,analysis_priority:s.priority,analysis_buyer_pool:s.buyer,analysis_gross_margin_pct:s.margin,analysis_market_low_pkr:s.marketLow,analysis_market_high_pkr:s.marketHigh,analysis_market_evidence:s.marketEvidence,analysis_sources:s.sources.join(' | '),analysis_confidence:s.confidence,analysis_demand_reason:s.demandReason,analysis_buyer_reason:s.buyerReason,analysis_price_reason:s.priceReason,analysis_margin_note:s.marginNote,analysis_stock_note:s.stockNote,analysis_summary:s.summary,analysis_action:s.action,analysis_version:s.version}));}
