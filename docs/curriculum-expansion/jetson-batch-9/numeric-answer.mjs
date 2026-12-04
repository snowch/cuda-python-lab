// Bounded decimal syntax, not JavaScript coercion: no hex, expressions or empty fields.
export const decimalTolerance=1e-12;
const decimal=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
function parse(token){
 if(token.length>64)return null;
 const m=decimal.exec(token);if(!m)return null;
 const exponent=Number(m[5]??0),fraction=m[3]??m[4]??"",digits=(m[2]??"")+fraction;
 if(!Number.isInteger(exponent)||Math.abs(exponent)>308)return null;
 const value=Number(token),coefficient=BigInt(digits)*(m[1]==="-"?-1n:1n);
 if(!Number.isFinite(value)||Math.abs(value)>1e9||coefficient<0n||value===0&&coefficient!==0n)return null;
 return {value,coefficient,shift:exponent-fraction.length};
}
function matchesInteger(parsed,expected){
 const {coefficient,shift}=parsed,target=BigInt(expected);
 return shift>=0?coefficient*10n**BigInt(shift)===target:coefficient===target*10n**BigInt(-shift);
}
export function matchesNumericAnswer(answer,fields){
 if(typeof answer!=="string"||answer.length>256)return false;
 const tokens=answer.split(",").map(s=>s.trim());
 if(tokens.length!==fields.length)return false;
 return fields.every(({kind,expected},i)=>{
  if(kind==="yesno")return tokens[i].toLowerCase()===(expected?"yes":"no");
  const parsed=parse(tokens[i]);if(!parsed)return false;
  if(kind==="integer")return matchesInteger(parsed,expected);
  return kind==="decimal"&&Math.abs(parsed.value-expected)<=decimalTolerance;
 });
}
