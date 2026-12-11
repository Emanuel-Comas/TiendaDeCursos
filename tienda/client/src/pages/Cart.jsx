
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { items, remove, clear } = useCart();

  const [cat, setCat] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/catalog')
      .then(setCat)
      .catch(() => setErr('No se pudo cargar el carrito.'));
  }, []);

  if (!cat && !err) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary"></div>
        <p className="text-white-50 mt-3">Cargando carrito...</p>
      </div>
    );
  }

  if (err && !cat) {
    return <div className="alert alert-danger">{err}</div>;
  }

  // Los precios y títulos se muestran desde el catálogo.
  // El servidor vuelve a calcular los importes al pagar.
  const lines = items.map(i => {
    const src = (i.type === 'video' ? cat.videos : cat.packs)
      .find(x => x.id === i.id);

    return src && !src.unlocked
      ? {
        ...i,
        title: src.title ?? src.name,
        price: src.price_cents
      }
      : null;
  }).filter(Boolean);

  const total = lines.reduce((s, l) => s + l.price, 0);

  const pay = async () => {
    setBusy(true);
    setErr('');

    try {
      const { url } = await api('/checkout', {
        method: 'POST',
        body: {
          items: lines.map(({ type, id }) => ({ type, id }))
        }
      });

      clear();
      window.location.href = url;

    } catch (e) {
      setErr(e.message || 'No se pudo iniciar el pago.');
      setBusy(false);
    }
  };

  return (
    <div className="container py-4">

      {/* Encabezado */}
      <div className="mb-4">
        <h2 className="fw-bold">
          <i className="bi bi-cart3 text-primary me-2"></i>
          Mi carrito
        </h2>

        <p className="text-white-50">
          Revisá tus contenidos antes de realizar la compra.
        </p>
      </div>

      <div className="row g-4">

        {/* Productos */}
        <div className="col-lg-8">

          <div className="card border-secondary shadow-sm text-white">

            <div className="card-header bg-transparent border-secondary py-3">
              <div className="d-flex justify-content-between align-items-center">
                <h5 className="mb-0 fw-bold text-white">
                  Productos seleccionados
                </h5>

                <span className="badge bg-primary">
                  {lines.length} productos
                </span>
              </div>
            </div>

            <div className="card-body">

              {!lines.length ? (
                <div className="text-center py-5">
                  <i className="bi bi-cart-x display-2 text-white-50"></i>

                  <h4 className="mt-3">Tu carrito está vacío</h4>

                  <p className="text-white-50">
                    Todavía no agregaste cursos ni videos.
                  </p>

                  <Link to="/" className="btn btn-primary mt-2">
                    <i className="bi bi-collection-play me-2"></i>
                    Explorar catálogo
                  </Link>
                </div>
              ) : (
                lines.map(l => (
                  <div
                    key={l.type + l.id}
                    className="d-flex align-items-center justify-content-between gap-3 py-3 border-bottom border-secondary"
                  >

                    <div className="d-flex align-items-center gap-3">

                      <div className="bg-primary bg-opacity-25 rounded-3 p-3">
                        <i className={`bi ${l.type === 'pack'
                            ? 'bi-box-seam'
                            : 'bi-camera-video'
                          } fs-3 text-primary`}></i>
                      </div>

                      <div>
                        <span className="badge bg-secondary mb-1">
                          {l.type === 'pack' ? 'Pack' : 'Video'}
                        </span>

                        <h6 className="fw-bold mb-1 text-white">
                          {l.title}
                        </h6>

                        <span className="text-white-50 small">
                          Contenido digital
                        </span>
                      </div>

                    </div>

                    <div className="text-end flex-shrink-0">
                      <div className="fw-bold text-primary mb-2">
                        {money(l.price)}
                      </div>

                      <button
                        className="btn btn-sm btn-outline-danger"
                        title="Eliminar del carrito"
                        onClick={() => remove(l.type, l.id)}
                      >
                        <i className="bi bi-trash"></i>
                        <span className="d-none d-sm-inline ms-1">
                          Quitar
                        </span>
                      </button>
                    </div>

                  </div>
                ))
              )}

            </div>

            {!!lines.length && (
              <div className="card-footer bg-transparent border-secondary">
                <div className="d-flex justify-content-between align-items-center">
                  <Link to="/" className="btn btn-outline-secondary">
                    <i className="bi bi-arrow-left me-2"></i>
                    Seguir comprando
                  </Link>

                  <button
                    className="btn btn-outline-danger btn-sm"
                    onClick={clear}
                  >
                    <i className="bi bi-trash me-1"></i>
                    Vaciar carrito
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Resumen */}
        <div className="col-lg-4">

          <div className="card border-secondary shadow-sm text-white">

            <div className="card-header bg-transparent border-secondary py-3">
              <h5 className="fw-bold mb-0 text-white">
                <i className="bi bi-receipt me-2 text-primary"></i>
                Resumen de compra
              </h5>
            </div>

            <div className="card-body">

              <div className="d-flex justify-content-between mb-3">
                <span className="text-white-50">Productos</span>
                <span>{lines.length}</span>
              </div>

              <div className="d-flex justify-content-between mb-3">
                <span className="text-white-50">Subtotal</span>
                <span>{money(total)}</span>
              </div>

              <hr className="border-secondary" />

              <div className="d-flex justify-content-between align-items-center mb-4">
                <span className="fw-bold">Total</span>

                <h4 className="text-primary fw-bold mb-0">
                  {money(total)}
                </h4>
              </div>

              {err && (
                <div className="alert alert-danger">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  {err}
                </div>
              )}

              <button
                className="btn btn-primary btn-lg w-100"
                disabled={!lines.length || busy}
                onClick={pay}
              >
                {busy ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Procesando...
                  </>
                ) : (
                  <>
                    <i className="bi bi-credit-card me-2"></i>
                    Pagar con Mercado Pago
                  </>
                )}
              </button>

              <div className="text-center mt-3">
                <small className="text-white-50">
                  <i className="bi bi-shield-check text-success me-1"></i>
                  Pago procesado de forma segura.
                </small>
              </div>

            </div>
          </div>

          <div className="card border-secondary mt-3 text-white">
            <div className="card-body">
              <h6 className="fw-bold text-white">
                <i className="bi bi-info-circle text-primary me-2"></i>
                Información
              </h6>

              <p className="text-white-50 small mb-0">
                Una vez confirmado el pago, los contenidos adquiridos
                quedarán disponibles en tu cuenta para reproducirlos.
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
