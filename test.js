// node test.js : the page's pure part (parsing, units, statistics, CSV)
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const m = { exports: {} }; new Function('module', src)(m);
const { FN, LineSplitter, parseLine, valueOf, Series, stats, si, byRange, fsText, parseSI, ticks, histogram, spread, toCsv, csvHead, csvRows, fromCsv, retime, Binner, F_OVER } = m.exports;
const eq = assert.deepStrictEqual, near = (a, b, e = 1e-12) => assert(Math.abs(a - b) <= e, `${a} != ${b}`);

// records split across chunks; a line as the meter sent it
const sp = new LineSplitter();
eq(sp.push('\x1eR,463,RES,5,19,6.77'), []);
const [l, r] = sp.push('98369E+07\r\n0,"No error"\r\n');
eq(parseLine(l), { type: 'R', seq: 463, fn: 'RES', range: 5, flags: 0x19, value: 67798369, sec: NaN });
eq(parseLine(r), { type: 'reply', text: '0,"No error"' });
eq(parseLine('\x1eS,fn=VOLT AC;range=0;rec=1').state, { fn: 'VOLT AC', range: '0', rec: '1' });
eq(parseLine('\x1eR,1,CURR,0,0,oops').type, 'other');

// power is amps x volts, period is 1/f, overloads and hunting are no value
const pw = parseLine('\x1eR,9,CURR,4,10,5.0000000E-01,4.0000000E+00');
near(valueOf('POW', pw), 2); near(valueOf('PER', { value: 50, flags: 0 }), .02);
assert(Number.isNaN(valueOf('PER', { value: 0, flags: 0 }))); assert(Number.isNaN(valueOf('RES', { value: 1, flags: 1 }))); assert(Number.isNaN(valueOf('DCV', { value: 1, flags: 2 })));

// uneven spacing: the average is by time, not by count (1 for 0.1 s, 11 readings; 0 for 0.4 s, 2)
const s = new Series();
for (let i = 0; i <= 10; i++) s.push(i * .01, 1, 0, 0);
s.push(.1001, 0, 0, 0); s.push(.5, 0, 0, 0);
const x = stats(s, 0, 1); near(x.integral, .1, 1e-4); near(x.avg, .2, 1e-3); near(x.rms, Math.sqrt(.2), 1e-3); eq(x.n, 13);
s.push(.52, NaN, 0, F_OVER); s.push(.54, 1, 0, 0); s.push(5, 1, 0, 0);     // an overload, a gap: nothing added
const y = stats(s, 0, 9); near(y.integral, x.integral); eq(y.over, 1); eq(stats(new Series(), 0, 1).n, 0);
const q = new Series(); [2, 4, 4, 4, 5, 5, 7, 9].forEach((v, i) => q.push(i, v, 0, 0)); near(stats(q, 0, 9).sd, Math.sqrt(32 / 7), 1e-9);
eq(histogram(q, 0, 9, 0, 2, 9, 7), [1, 0, 3, 2, 0, 1, 1]);
const g = new Series(); for (let i = 0; i < 10000; i++) g.push(i, i, 0, 0); eq([g.v[9999], g.lower(5000)], [9999, 5000]);

// units: the digits follow the range as on the meter
eq(byRange(1.23456, 5, 'V'), ['1.2346', 'V']); eq(byRange(-.0123456, .05, 'V'), ['-12.346', 'mV']); eq(byRange(1.2e-5, 5e-4, 'A'), ['12.00', 'µA']);
eq(byRange(100143, 5e5, 'Ω'), ['100.14', 'kΩ']); eq(byRange(1.003e-7, 5e-7, 'F'), ['100.30', 'nF']); eq(byRange(24.567, 0, '°C'), ['24.57', '°C']); eq(byRange(50.01, 0, 'Hz'), ['50.0100', 'Hz']);
eq(si(-3.2e-3, 'A'), '-3.2000 mA'); eq(si(0, 'V'), '0.0000 V'); eq(si(NaN, 'V'), '--');
eq(Object.values(FN).filter(f => f.r).map(f => f.r.map(v => fsText(v, f.ru || f.unit)).join()).slice(0, 3), ['50 mV,500 mV,5 V,50 V,500 V,1 kV', '500 mV,5 V,50 V,500 V,750 V', '500 µA,5 mA,50 mA,500 mA,5 A,10 A']);
eq(FN.CAP.r.map(v => fsText(v, 'F')).join(), '50 nF,500 nF,5 µF,50 µF,500 µF,5 mF,50 mF');
near(parseSI('500u'), 5e-4); near(parseSI('10k'), 1e4); near(parseSI('4.7kΩ'), 4700); near(parseSI('3.3V'), 3.3); near(parseSI('-1.5 mA'), -.0015); near(parseSI('2M'), 2e6); near(parseSI('1e-3'), .001); eq(parseSI('abc'), null); eq(parseSI(''), null);
eq(ticks(0, 10, 5).at, [0, 2, 4, 6, 8, 10]);
const t = spread(1, 3, .017, .99); assert(t[0] > .99 && t[1] > t[0] && t[2] > t[1]);

const csv = toCsv('RES', s, 0, 0).split('\r\n');
eq(csv[0], 'time_iso,elapsed_s,value_ohm,range,status'); eq(csv[1], '1970-01-01T00:00:00.000Z,0.0000,1.000000e+0,500ohm,ok'); assert(csv[14].endsWith(',,500ohm,over'));
const p = new Series(); p.push(0, 2, 4, 0, 4); eq(toCsv('POW', p, 0, 0).split('\r\n')[1], '1970-01-01T00:00:00.000Z,0.0000,2.000000e+0,5.000000e-1,4.000000e+0,5A,ok');

// a long log: mean, min and max per interval, the last one cut short
const b = new Series(1), bn = new Binner(b);
for (let i = 0; i < 250; i++) bn.add(i * .01, i === 150 ? 9 : 1, 0, 0); bn.flush(true);
eq([b.n, ...b.t.slice(0, 3)], [3, 1, 2, 2.49]); eq([b.v[0], b.lo[1], b.hi[1]], [1, 1, 9]); near(b.v[1], 1.08);
const bs = stats(b, 0, 9); eq([bs.min, bs.max], [1, 9]); near(bs.integral, 1 + 1.08 + .49, 1e-9); near(bs.time, 2.49, 1e-9);

// CSV: written in pieces it is the same file; read back it is the same data
eq(csvHead('RES', s) + csvRows('RES', s, 0, 0, 0, 5) + csvRows('RES', s, 0, 0, 5, s.n), toCsv('RES', s, 0, 0));
const wall = Date.UTC(2026, 11, 31), back = fromCsv(toCsv('ACV', b, 0, wall), 'demo-ACV-20261231-120000.csv');
eq([back.id, back.wall, back.s.n, back.s.hi[1], back.s.step], ['ACV', wall, 3, 9, 1]); near(stats(back.s, 0, 9).integral, bs.integral, 1e-6);
const rb = fromCsv(toCsv('RES', s, 0, wall) + '2026-12-31T00:0', 'renamed.csv'); eq([rb.id, rb.s.n, rb.s.f[13]], ['RES', s.n, F_OVER]); near(stats(rb.s, 0, 9).avg, y.avg, 1e-3);
const pb = fromCsv(toCsv('POW', p, 0, wall), 'POW-20261231-120000.csv'); eq([pb.id, pb.s.w[0], pb.s.r[0]], ['POW', 4, 4]);
assert.throws(() => fromCsv('a,b\n1,2', 'x.csv'));
// a burst after the meter redrew its screen (arrivals from a real meter): 4 from the start of the gap, 3 from its end
const bt = retime(.5214, [.665, .6678, .6705, .6732, .6761, .6767, .6848]);
[.5377, .554, .5703, .5866, .6522, .6685, .6848].forEach((x, i) => near(bt[i], x, 1e-9));
// a short stop: three readings in three periods, none dropped
retime(1, [1.0403, 1.0404, 1.0489]).forEach((x, i) => near(x, 1.0489 - (2 - i) * .0163, 1e-4));
[1, 2, 3, 5, 12].forEach(n => { const o = retime(1, Array.from({ length: n }, (_, i) => 1.06 + i * .0027)); assert(o.every((x, i) => x > (i ? o[i - 1] : 1))); near(o[n - 1], 1.06 + (n - 1) * .0027); });

console.log('ok');
