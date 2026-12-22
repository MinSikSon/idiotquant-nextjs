import type { ReactNode } from "react";
import { DetailHelp } from "./detailHelp";
import styles from "./groupStrategy.module.css";

export default function StrategyRow({ id, label, help, unit, own, wide, children }: {
  id?: string;
  label: string;
  help?: ReactNode;
  unit?: string;
  own?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return <div className={styles.row} data-own={own} data-wide={wide}>
    <span className={styles.label}>
      {id ? <label htmlFor={id}>{label}</label> : <span>{label}</span>}
      {help && <DetailHelp label={label}>{help}</DetailHelp>}
    </span>
    {children}
    {unit && <span className={styles.unit}>{unit}</span>}
  </div>;
}
