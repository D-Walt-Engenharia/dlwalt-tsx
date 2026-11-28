import Image from "next/image";
import styles from "./SiteFlags.module.css";

export function SiteFlags() {
    return (
        <span className={styles.flags}>
            <Image src="/bandeiras/brasil.svg" width={30} height={21} alt="Bandeira do Brasil" unoptimized />
            <Image src="/bandeiras/rondonia.svg" width={30} height={21} alt="Bandeira de Rondônia" unoptimized />
        </span>
    );
}
