export default function Loading() {
  const sk = (w: string, h: number, r = 8) => <div className="sk" style={{ width: w, height: h, borderRadius: r }} />;
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="جارٍ التحميل">
      <div className="flex flex-col gap-2.5">{sk('120px', 12)}{sk('280px', 30)}{sk('220px', 12)}</div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">{[0, 1, 2, 3].map((i) => <div key={i} className="card flex flex-col gap-3">{sk('50%', 12)}{sk('40%', 30)}{sk('70%', 10)}</div>)}</div>
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="card flex items-end gap-2.5 h-[260px]">{[20, 35, 55, 80, 95, 88, 70, 58, 46, 34, 24, 15].map((h, i) => <div key={i} className="sk flex-1" style={{ height: `${h}%` }} />)}</div>
        <div className="card flex flex-col gap-3.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex gap-3 items-center"><div className="sk w-[38px] h-[38px] !rounded-full" /><div className="flex-1 flex flex-col gap-2">{sk('60%', 11)}{sk('35%', 9)}</div></div>)}</div>
      </div>
    </div>
  );
}
