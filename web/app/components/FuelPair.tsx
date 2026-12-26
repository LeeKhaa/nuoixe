// Khung giá xăng | dầu chia đôi: trang chủ và trang giá xăng
export type Delta = { dir?: string; arrow?: string; word?: string; diff?: string };
export type Fuel = Delta & { name: string; price: string; date: string; time: string };

export const DeltaMark = ({ x }: { x: Delta }) => (x.dir
  ? <span className={`hm-delta hm-delta--${x.dir}`}><span aria-hidden="true">{x.arrow}</span><span className="visually-hidden">{x.word}</span> {x.diff}</span>
  : null);

export function FuelPair({ fuels, showDate = true }: { fuels: Fuel[]; showDate?: boolean }) {
  return (
    <div className="hm-fuel__g">{fuels.map((x) => <div className="hm-fuel__i" key={x.name}>
      <h3 className="hm-fuel__n">{x.name}</h3>
      <dl className="hm-fuel__d">
        <dt>Vùng 1 {showDate && <span className="hm-fuel__date">từ {x.time} {x.date}</span>}</dt>
        <dd className="hm-fuel__price"><strong>{x.price}</strong><span>đ/lít</span> <DeltaMark x={x} /></dd>
      </dl>
    </div>)}</div>
  );
}
