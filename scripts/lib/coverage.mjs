/** 逐个比对预期键和实际完成记录。缺失、重复或意外执行均抛错。 */
export function verifyKeys(expected, actual, label) {
  const missing = new Set(expected);
  const extra = actual.filter(key => !missing.delete(key));
  if (missing.size || extra.length || expected.length!==actual.length) {
    throw Error(label+' 缺失 '+[...missing].join(',')+'，重复或意外 '+extra.join(','));
  }
}
