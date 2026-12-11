
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { useCart } from '../context/CartContext';

export default function Catalog() {
  const [data, setData] = useState({ videos: [], packs: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const cart = useCart();

  useEffect(() => {
    api('/catalog')
      .then(setData)
      .catch(() => setError('No se pudo cargar el catálogo.'))
      .finally(() => setLoading(false));
  }, []);

  const Btn = ({ type, id, unlocked }) => {
    if (unlocked) return null;

    const added = cart.has(type, id);

    return (
      <button
        className={`btn ${added ? 'btn-outline-secondary' : 'btn-primary'} w-100`}
        onClick={() =>
          added ? cart.remove(type, id) : cart.add(type, id)
        }
      >
        <i className={`bi ${added ? 'bi-cart-dash' : 'bi-cart-plus'} me-2`}></i>
        {added ? 'Quitar del carrito' : 'Agregar al carrito'}
      </button>
    );
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary"></div>
        <p className="text-secondary mt-3">Cargando catálogo...</p>
      </div>
    );
  }

  if (error) {
    return <div className="alert alert-danger">{error}</div>;
  }

  return (
    <div className="container-fluid py-3">

      {/* Encabezado */}
      <div className="mb-4">
        <h2 className="fw-bold mb-1">
          <i className="bi bi-collection-play text-primary me-2"></i>
          Nuestro catálogo
        </h2>

        <p className="text-secondary mb-0">
          Explorá nuestros cursos y contenidos exclusivos.
        </p>
      </div>

      {/* Packs */}
      <section className="mb-5">
        <div className="d-flex align-items-center gap-2 mb-3">
          <h3 className="fw-bold mb-0">Packs</h3>
          <span className="badge bg-primary">
            {data.packs.length}
          </span>
        </div>

        {data.packs.length === 0 ? (
          <div className="alert alert-secondary">
            Todavía no hay packs disponibles.
          </div>
        ) : (
          <div className="row g-4">
            {data.packs.map(p => (
              <div className="col-sm-6 col-lg-4" key={p.id}>
                <div className={`card h-100 border-secondary shadow-sm ${p.unlocked ? '' : 'lock'}`}>
                  <div className="card-body d-flex flex-column">

                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <span className={`badge ${p.unlocked ? 'bg-success' : 'bg-secondary'}`}>
                        <i className={`bi ${p.unlocked ? 'bi-unlock' : 'bi-lock'} me-1`}></i>
                        {p.unlocked ? 'Desbloqueado' : 'Pack'}
                      </span>

                      <i className="bi bi-box-seam fs-3 text-primary"></i>
                    </div>

                    <h5 className="card-title fw-bold">{p.name}</h5>

                    <p className="card-text text-secondary">
                      {p.description || 'Pack de contenidos exclusivos.'}
                    </p>

                    <div className="bg-dark bg-opacity-25 rounded p-3 mb-3">
                      <small className="text-secondary d-block mb-2">
                        <i className="bi bi-play-circle me-1"></i>
                        Contenido incluido
                      </small>

                      {p.videos.map(v => (
                        <div key={v.id} className="small mb-1">
                          <i className="bi bi-check2 text-success me-2"></i>
                          {v.title}
                        </div>
                      ))}
                    </div>

                    <div className="mt-auto">
                      <h4 className="fw-bold text-primary mb-3">
                        {money(p.price_cents)}
                      </h4>

                      <Btn
                        type="pack"
                        id={p.id}
                        unlocked={p.unlocked}
                      />
                    </div>

                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Videos */}
      <section>
        <div className="d-flex align-items-center gap-2 mb-3">
          <h3 className="fw-bold mb-0">Videos y cursos</h3>
          <span className="badge bg-primary">
            {data.videos.length}
          </span>
        </div>

        {data.videos.length === 0 ? (
          <div className="alert alert-secondary">
            Todavía no hay videos disponibles.
          </div>
        ) : (
          <div className="row g-4">
            {data.videos.map(v => (
              <div className="col-sm-6 col-lg-4" key={v.id}>
                <div className={`card h-100 border-secondary shadow-sm ${v.unlocked ? '' : 'lock'}`}>
                  <div className="card-body d-flex flex-column">

                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className={`badge ${v.unlocked ? 'bg-success' : 'bg-secondary'}`}>
                        <i className={`bi ${v.unlocked ? 'bi-unlock' : 'bi-lock'} me-1`}></i>
                        {v.unlocked ? 'Disponible' : 'Bloqueado'}
                      </span>

                      <i className="bi bi-camera-video fs-3 text-primary"></i>
                    </div>

                    <h5 className="card-title fw-bold">
                      {v.title}
                    </h5>

                    <p className="card-text text-secondary">
                      {v.description || 'Contenido exclusivo.'}
                    </p>

                    <div className="mt-auto">

                      {v.unlocked ? (
                        <Link
                          to={`/ver/${v.id}`}
                          className="btn btn-success w-100"
                        >
                          <i className="bi bi-play-fill me-2"></i>
                          Reproducir video
                        </Link>
                      ) : (
                        <>
                          <h4 className="fw-bold text-primary mb-3">
                            {money(v.price_cents)}
                          </h4>

                          <Btn
                            type="video"
                            id={v.id}
                            unlocked={v.unlocked}
                          />
                        </>
                      )}

                    </div>

                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {data.videos.length === 0 && data.packs.length === 0 && (
        <div className="text-center text-secondary py-5">
          <i className="bi bi-inbox display-3"></i>
          <h4 className="mt-3">Catálogo vacío</h4>
          <p>Próximamente habrá nuevos contenidos.</p>
        </div>
      )}

    </div>
  );
}
