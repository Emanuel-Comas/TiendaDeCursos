
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);

    try {
      await login(mode, email, pw);
      nav('/');
    } catch (e) {
      setErr(e.message || 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };

  const toggleMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setErr('');
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">

        <div className="col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5">

          <div className="card border-secondary shadow-lg">

            <div className="card-body p-4 p-md-5 p-lg-5">

              {/* Encabezado */}
              <div className="text-center mb-4">

                <div className="mb-3">
                  <i className="bi bi-person-circle text-primary"
                    style={{ fontSize: '3.5rem' }}>
                  </i>
                </div>

                <h2 className="fw-bold text-white">
                  {mode === 'login' ? 'Bienvenido' : 'Crear cuenta'}
                </h2>

                <p className="text-white-50 mb-0">
                  {mode === 'login'
                    ? 'Ingresá a tu cuenta para continuar.'
                    : 'Registrate para acceder a tus contenidos.'}
                </p>

              </div>

              {/* Formulario */}
              <form onSubmit={submit}>

                <div className="mb-3">

                  <label className="form-label text-white">
                    Correo electrónico
                  </label>

                  <div className="input-group">
                    <span className="input-group-text bg-dark border-secondary text-white-50">
                      <i className="bi bi-envelope"></i>
                    </span>

                    <input
                      type="email"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="tu@email.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>

                </div>

                <div className="mb-4">

                  <label className="form-label text-white">
                    Contraseña
                  </label>

                  <div className="input-group">
                    <span className="input-group-text bg-dark border-secondary text-white-50">
                      <i className="bi bi-lock"></i>
                    </span>

                    <input
                      type="password"
                      className="form-control bg-dark text-white border-secondary"
                      placeholder="Mínimo 10 caracteres"
                      value={pw}
                      onChange={e => setPw(e.target.value)}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      minLength={10}
                      required
                    />
                  </div>

                </div>

                {/* Error */}
                {err && (
                  <div className="alert alert-danger py-2">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    {err}
                  </div>
                )}

                {/* Botón principal */}
                <button
                  type="submit"
                  className="btn btn-primary btn-lg w-100 mb-3"
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Procesando...
                    </>
                  ) : (
                    <>
                      <i className={`bi ${mode === 'login'
                        ? 'bi-box-arrow-in-right'
                        : 'bi-person-plus'} me-2`}>
                      </i>

                      {mode === 'login' ? 'Ingresar' : 'Registrarme'}
                    </>
                  )}
                </button>

              </form>

              <hr className="border-secondary" />

              {/* Cambio de modo */}
              <div className="text-center">

                <p className="text-white-50 small mb-2">
                  {mode === 'login'
                    ? '¿Todavía no tenés una cuenta?'
                    : '¿Ya tenés una cuenta?'}
                </p>

                <button
                  type="button"
                  className="btn btn-outline-primary w-100"
                  onClick={toggleMode}
                >
                  {mode === 'login'
                    ? 'Crear cuenta'
                    : 'Ya tengo cuenta'}
                </button>

              </div>

            </div>
          </div>

          {/* Información inferior */}
          <div className="text-center mt-4">
            <small className="text-white-50">
              <i className="bi bi-shield-check text-success me-1"></i>
              Tus datos están protegidos.
            </small>
          </div>

        </div>
      </div>
    </div>
  );
}
