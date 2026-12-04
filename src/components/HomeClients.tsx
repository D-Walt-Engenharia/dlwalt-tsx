import styles from "./HomeClients.module.css";

const clients = [
  { projectId: 2, name: "Frigorífico Godoy" },
  { projectId: 12, name: "Hospital Monte Sinai" },
  { projectId: 14, name: "Fisk Centro de Ensino" },
  { projectId: 13, name: "Centro Educacional Monteiro Lobato" },
  { projectId: 3, name: "Supermercado Bompreço" },
  { projectId: 4, name: "Senhor dos Carros" },
  { projectId: 7, name: "Espaço Corpo e Mente" },
  { projectId: 8, name: "Gelo Cristal" },
];

export function HomeClients() {
  return (
    <section id="clientes" aria-labelledby="clientes-titulo" className={styles.band}>
      <div className={styles.wrap}>
        <h2 id="clientes-titulo">
          Clientes que confiam <span>em nosso trabalho</span>
        </h2>
        <ul className={styles.wall}>
          {clients.map(({ projectId, name }) => (
            <li key={projectId}>
              <a href={`/projetos/${projectId}`} aria-label={`Ver projeto de ${name}`}>
                <img
                  src={`/clientes/cliente-${projectId}.webp`}
                  alt={name}
                  width={135}
                  height={52}
                  loading="lazy"
                  decoding="async"
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
