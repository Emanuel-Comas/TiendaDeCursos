
import { Link } from 'react-router-dom';

export default function Home() {
    return (
        <div className="home-page">

            <section className="home-hero">
                <div className="home-icon">🎬</div>

                <h1>¡Bienvenidos a Tienda Online!</h1>

                <p>
                    Logueate para ver nuestros cursos y videos.
                </p>

                <p className="home-description">
                    Encontrá contenido exclusivo, aprendé y disfrutá
                    de nuestros cursos desde cualquier lugar.
                </p>

                <Link to="/login" className="home-button">
                    Iniciar sesión
                </Link>

                <p className="home-register">
                    ¿Todavía no tenés cuenta?
                    {' '}
                    <Link to="/login">Registrate acá</Link>
                </p>
            </section>




            <section className="home-contact">

                <div className="text-center mb-4">
                    <span className="badge bg-primary mb-2">
                        ESTAMOS PARA AYUDARTE
                    </span>

                    <h2>¿Hablamos?</h2>

                    <p>
                        ¿Tenés alguna consulta? Estamos para ayudarte.
                        Contactanos por cualquiera de estos medios.
                    </p>
                </div>

                <div className="row g-3 justify-content-center">

                    <div className="col-md-5">
                        <a
                            href="mailto:contacto@tutienda.com"
                            className="contact-card p-4"
                        >
                            <div className="d-flex align-items-center gap-3">

                                <div className="bg-primary bg-opacity-25 text-primary rounded-3 p-3">
                                    <i className="bi bi-envelope-fill fs-3"></i>
                                </div>

                                <div>
                                    <h6 className="fw-bold mb-1">Email</h6>
                                    <div>contacto@tutienda.com</div>
                                    <small>Escribinos cuando quieras</small>
                                </div>

                                <i className="bi bi-arrow-right ms-auto"></i>
                            </div>
                        </a>
                    </div>

                    <div className="col-md-5">
                        <a
                            href="https://wa.me/549XXXXXXXXXX"
                            target="_blank"
                            rel="noreferrer"
                            className="contact-card p-4"
                        >
                            <div className="d-flex align-items-center gap-3">

                                <div className="bg-success bg-opacity-25 text-success rounded-3 p-3">
                                    <i className="bi bi-whatsapp fs-3"></i>
                                </div>

                                <div>
                                    <h6 className="fw-bold mb-1">WhatsApp</h6>
                                    <div>Atención personalizada</div>
                                    <small>Contactanos directamente</small>
                                </div>

                                <i className="bi bi-arrow-right ms-auto"></i>
                            </div>
                        </a>
                    </div>

                </div>
            </section>




            <footer className="home-footer">
                © 2026 Tienda Online - Todos los derechos reservados.
            </footer>

        </div>
    );
}
