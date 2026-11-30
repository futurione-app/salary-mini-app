
const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
function rub(c){return fmt.format(c/100).replace(/[\u00a0\u202f]/g,' ')+' ₽'}
function num(n){return fmt.format(n).replace(/[\u00a0\u202f]/g,' ')}
const monthNames=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const monthShort=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
const pad=n=>String(n).padStart(2,'0');
function dateKey(y,m,d){return `${y}-${pad(m+1)}-${pad(d)}`}
function parts(key){return key.split('-').map(Number)}
function validDate(key){if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;const[y,m,d]=parts(key);return y>=1900&&y<=2199&&m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate()}

export { rub, num, monthNames, monthShort, pad, dateKey, parts, validDate };
