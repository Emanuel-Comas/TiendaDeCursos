import { useEffect, useState } from 'react';
import { api, money } from '../api';

export default function Admin() {
  const [cat, setCat] = useState({ videos: [], packs: [] });
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('info');

  const [v, setV] = useState({
    title: '',
    description: '',
    price: ''
  });
  const [file, setFile] = useState(null);
  const [videoInputKey, setVideoInputKey] = useState(0);

  const [pk, setPk] = useState({
    name: '',
    description: '',
    price: '',
    ids: []
  });

  const [editingVideo, setEditingVideo] = useState(null);
  const [editV, setEditV] = useState({});
  const [editFile, setEditFile] = useState(null);
  const [editVideoInputKey, setEditVideoInputKey] = useState(0);

  const [editingPack, setEditingPack] = useState(null);
  const [editPk, setEditPk] = useState({});

  const [busy, setBusy] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const toCents = (s) => Math.round(Number(s) * 100);

  const showAlert = (text, type = 'info') => {
    setMsg(text);
    setMsgType(type);
  };

  const formatBytes = (bytes) => {
    if (typeof bytes !== 'number' || Number.isNaN(bytes)) return '';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  };

  const validatePrice = (val) => {
    if (val === '' || val === null || val === undefined) return false;
    const num = Number(val);
    return !Number.isNaN(num) && Number.isFinite(num) && num >= 0;
  };

  const load = async () => {
    try {
      setLoadingCatalog(true);
      const data = await api('/catalog');
      setCat({
        videos: Array.isArray(data?.videos) ? data.videos : [],
        packs: Array.isArray(data?.packs) ? data.packs : []
      });
    } catch (e) {
      showAlert(e.message || 'Error al cargar el catálogo', 'danger');
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // ==========================================
  // SUBIR VIDEO
  // ==========================================

  const addVideo = async (e) => {
    e.preventDefault();

    if (!v.title.trim()) {
      showAlert('Ingresá un título para el video', 'warning');
      return;
    }

    if (!validatePrice(v.price)) {
      showAlert('Ingresá un precio válido mayor o igual a 0', 'warning');
      return;
    }

    if (!file) {
      showAlert('Seleccioná un archivo de video', 'warning');
      return;
    }

    const f = new FormData();
    f.append('title', v.title);
    f.append('description', v.description);
    f.append('price_cents', toCents(v.price));
    f.append('file', file);

    try {
      setBusy(true);
      setMsg('');

      await api('/admin/videos', {
        method: 'POST',
        form: f
      });

      showAlert('Video subido correctamente', 'success');

      setV({ title: '', description: '', price: '' });
      setFile(null);
      setVideoInputKey((k) => k + 1);

      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo subir el video', 'danger');
    } finally {
      setBusy(false);
    }
  };

  // ==========================================
  // EDITAR VIDEO
  // ==========================================

  const startEditVideo = (video) => {
    setEditingVideo(video.id);

    setEditV({
      title: video.title,
      description: video.description || '',
      price: (video.price_cents / 100).toFixed(2)
    });

    setEditFile(null);
    setEditVideoInputKey((k) => k + 1);
    setMsg('');
  };

  const cancelEditVideo = () => {
    setEditingVideo(null);
    setEditV({});
    setEditFile(null);
  };

  const saveVideo = async (e) => {
    e.preventDefault();

    if (!editV.title || !editV.title.trim()) {
      showAlert('El título del video es obligatorio', 'warning');
      return;
    }

    if (!validatePrice(editV.price)) {
      showAlert('Ingresá un precio válido mayor o igual a 0', 'warning');
      return;
    }

    const f = new FormData();

    f.append('title', editV.title);
    f.append('description', editV.description);
    f.append('price_cents', toCents(editV.price));

    if (editFile) {
      f.append('file', editFile);
    }

    try {
      setBusy(true);

      await api('/admin/videos/' + editingVideo, {
        method: 'PATCH',
        form: f
      });

      showAlert('Video actualizado correctamente', 'success');
      setEditingVideo(null);
      setEditFile(null);

      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo actualizar el video', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const deleteVideo = async (id) => {
    if (!confirm('¿Eliminar este video?')) return;

    try {
      setBusy(true);

      await api('/admin/videos/' + id, {
        method: 'DELETE'
      });

      if (editingVideo === id) {
        cancelEditVideo();
      }

      showAlert('Video eliminado', 'success');
      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo eliminar el video', 'danger');
    } finally {
      setBusy(false);
    }
  };

  // ==========================================
  // CREAR PACK
  // ==========================================

  const addPack = async (e) => {
    e.preventDefault();

    if (!pk.name.trim()) {
      showAlert('Ingresá un nombre para el pack', 'warning');
      return;
    }

    if (!validatePrice(pk.price)) {
      showAlert('Ingresá un precio válido mayor o igual a 0', 'warning');
      return;
    }

    if (!Array.isArray(pk.ids) || pk.ids.length === 0) {
      showAlert('Seleccioná al menos un video para el pack', 'warning');
      return;
    }

    try {
      setBusy(true);

      await api('/admin/packs', {
        method: 'POST',
        body: {
          name: pk.name,
          description: pk.description,
          price_cents: toCents(pk.price),
          video_ids: pk.ids
        }
      });

      showAlert('Pack creado correctamente', 'success');

      setPk({
        name: '',
        description: '',
        price: '',
        ids: []
      });

      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo crear el pack', 'danger');
    } finally {
      setBusy(false);
    }
  };

  // ==========================================
  // EDITAR PACK
  // ==========================================

  const startEditPack = async (id) => {
    try {
      setBusy(true);
      const data = await api('/admin/packs/' + id);

      setEditingPack(id);

      setEditPk({
        name: data.name,
        description: data.description || '',
        price: (data.price_cents / 100).toFixed(2),
        ids: Array.isArray(data.video_ids) ? data.video_ids : []
      });

      setMsg('');
    } catch (e) {
      showAlert(e.message || 'No se pudo cargar el pack', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const cancelEditPack = () => {
    setEditingPack(null);
    setEditPk({});
  };

  const savePack = async (e) => {
    e.preventDefault();

    if (!editPk.name || !editPk.name.trim()) {
      showAlert('El nombre del pack es obligatorio', 'warning');
      return;
    }

    if (!validatePrice(editPk.price)) {
      showAlert('Ingresá un precio válido mayor o igual a 0', 'warning');
      return;
    }

    if (!Array.isArray(editPk.ids) || editPk.ids.length === 0) {
      showAlert('Seleccioná al menos un video para el pack', 'warning');
      return;
    }

    try {
      setBusy(true);

      await api('/admin/packs/' + editingPack, {
        method: 'PATCH',
        body: {
          name: editPk.name,
          description: editPk.description,
          price_cents: toCents(editPk.price),
          video_ids: editPk.ids
        }
      });

      showAlert('Pack actualizado correctamente', 'success');
      setEditingPack(null);

      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo actualizar el pack', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const deletePack = async (id) => {
    if (!confirm('¿Eliminar este pack?')) return;

    try {
      setBusy(true);

      await api('/admin/packs/' + id, {
        method: 'DELETE'
      });

      if (editingPack === id) {
        cancelEditPack();
      }

      showAlert('Pack eliminado', 'success');
      await load();
    } catch (e) {
      showAlert(e.message || 'No se pudo eliminar el pack', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const getAlertIcon = (type) => {
    if (type === 'success') return 'bi-check-circle-fill';
    if (type === 'danger') return 'bi-exclamation-octagon-fill';
    if (type === 'warning') return 'bi-exclamation-triangle-fill';
    return 'bi-info-circle-fill';
  };

  const videoTitleById = new Map(cat.videos.map((vid) => [vid.id, vid.title]));

  // ==========================================
  // INTERFAZ
  // ==========================================

  return (
    <div className="container-fluid py-4 px-3 px-md-4 bg-body-tertiary min-vh-100">
      {/* ENCABEZADO Y RESUMEN */}
      <div className="row g-3 align-items-center mb-4">
        <div className="col-12 col-lg">
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="badge text-bg-primary rounded-pill px-3 py-2">
              <i className="bi bi-shield-lock-fill me-1"></i>
              Panel Admin
            </span>
            {busy && (
              <span className="badge text-bg-secondary rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2">
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                Procesando...
              </span>
            )}
          </div>
          <h1 className="h3 mb-1 fw-bold text-body">Gestión de Catálogo</h1>
          <p className="text-body-secondary mb-0 small">
            Administrá videos individuales, archivos multimedia y packs temáticos.
          </p>
        </div>

        <div className="col-12 col-lg-auto">
          <div className="row g-2">
            <div className="col-6 col-sm-auto">
              <div className="card border-0 shadow-sm rounded-3">
                <div className="card-body py-2 px-3 d-flex align-items-center gap-3">
                  <div className="bg-primary-subtle text-primary rounded-3 p-2 d-flex align-items-center justify-content-center">
                    <i className="bi bi-camera-video-fill fs-5"></i>
                  </div>
                  <div>
                    <div className="text-body-secondary small lh-1">Videos</div>
                    <div className="fw-bold fs-5 lh-sm mt-1">{cat.videos.length}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-6 col-sm-auto">
              <div className="card border-0 shadow-sm rounded-3">
                <div className="card-body py-2 px-3 d-flex align-items-center gap-3">
                  <div className="bg-success-subtle text-success rounded-3 p-2 d-flex align-items-center justify-content-center">
                    <i className="bi bi-collection-play-fill fs-5"></i>
                  </div>
                  <div>
                    <div className="text-body-secondary small lh-1">Packs</div>
                    <div className="fw-bold fs-5 lh-sm mt-1">{cat.packs.length}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ALERTA DE ESTADO */}
      {msg && (
        <div
          className={`alert alert-${msgType} alert-dismissible fade show shadow-sm rounded-3 d-flex align-items-start gap-2 mb-4`}
          role="alert"
        >
          <i className={`bi ${getAlertIcon(msgType)} fs-5 flex-shrink-0 mt-0.5`}></i>
          <div className="flex-grow-1 text-break">{msg}</div>
          <button
            type="button"
            className="btn-close"
            aria-label="Cerrar"
            onClick={() => setMsg('')}
          ></button>
        </div>
      )}

      {/* INDICADOR DE CARGA INICIAL */}
      {loadingCatalog && (
        <div className="card border-0 shadow-sm rounded-3 mb-4">
          <div className="card-body py-4 d-flex align-items-center justify-content-center gap-3 text-body-secondary">
            <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></div>
            <span>Cargando catálogo...</span>
          </div>
        </div>
      )}

      {/* SECCIÓN 1: VIDEOS */}
      <div className="row g-4 mb-5">
        {/* SUBIR VIDEO */}
        <div className="col-12 col-xl-4">
          <div className="card border-0 shadow-sm rounded-3 h-100">
            <div className="card-header bg-body border-bottom py-3 px-4 rounded-top-3">
              <h2 className="h5 mb-0 fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-cloud-upload-fill text-primary"></i>
                Subir nuevo video
              </h2>
            </div>

            <div className="card-body p-4">
              <form onSubmit={addVideo} noValidate>
                <div className="mb-3">
                  <label htmlFor="video-title" className="form-label fw-medium">
                    Título <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary">
                      <i className="bi bi-type"></i>
                    </span>
                    <input
                      id="video-title"
                      type="text"
                      className="form-control"
                      placeholder="Ej. Introducción al entrenamiento"
                      value={v.title}
                      disabled={busy}
                      onChange={(e) => setV({ ...v, title: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="video-description" className="form-label fw-medium">
                    Descripción
                  </label>
                  <textarea
                    id="video-description"
                    rows="3"
                    className="form-control"
                    placeholder="Describí brevemente el contenido del video..."
                    value={v.description}
                    disabled={busy}
                    onChange={(e) => setV({ ...v, description: e.target.value })}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="video-price" className="form-label fw-medium">
                    Precio en pesos <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary fw-semibold">$</span>
                    <input
                      id="video-price"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      placeholder="0.00"
                      value={v.price}
                      disabled={busy}
                      onChange={(e) => setV({ ...v, price: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label htmlFor="video-file" className="form-label fw-medium">
                    Archivo de video <span className="text-danger">*</span>
                  </label>
                  <input
                    key={videoInputKey}
                    id="video-file"
                    type="file"
                    accept="video/mp4,video/webm"
                    className="form-control"
                    disabled={busy}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                  <div className="form-text">Formatos admitidos: MP4, WebM.</div>

                  {file && (
                    <div className="mt-2 p-2 px-3 rounded-3 bg-primary-subtle text-primary-emphasis small d-flex align-items-center justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <i className="bi bi-file-earmark-play-fill flex-shrink-0"></i>
                        <span className="text-truncate fw-medium">{file.name}</span>
                      </div>
                      <span className="badge text-bg-light border text-body flex-shrink-0">
                        {formatBytes(file.size)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100 py-2 fw-semibold d-inline-flex align-items-center justify-content-center gap-2"
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                      Subiendo video...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-upload"></i>
                      Subir video
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* LISTADO Y EDICIÓN DE VIDEOS */}
        <div className="col-12 col-xl-8">
          <div className="card border-0 shadow-sm rounded-3 h-100">
            <div className="card-header bg-body border-bottom py-3 px-4 rounded-top-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <h2 className="h5 mb-0 fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-film text-primary"></i>
                Administrar videos
                <span className="badge text-bg-primary rounded-pill">{cat.videos.length}</span>
              </h2>
            </div>

            <div className="card-body p-4">
              {cat.videos.length === 0 ? (
                <div className="text-center py-5 px-3 bg-body-tertiary rounded-3 border border-dashed">
                  <i className="bi bi-camera-video-off fs-1 text-body-secondary d-block mb-2"></i>
                  <h3 className="h6 fw-semibold mb-1">No hay videos cargados</h3>
                  <p className="text-body-secondary small mb-0">
                    Utilizá el formulario de subida para agregar tu primer video al catálogo.
                  </p>
                </div>
              ) : (
                <div className="row g-3">
                  {cat.videos.map((x) => {
                    const isEditing = editingVideo === x.id;

                    return (
                      <div className="col-12" key={x.id}>
                        <div
                          className={`card rounded-3 shadow-sm ${isEditing ? 'border-primary bg-body-tertiary' : 'border bg-body'
                            }`}
                        >
                          <div className="card-body p-3 p-md-4">
                            {isEditing ? (
                              <form onSubmit={saveVideo} noValidate>
                                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                                  <h3 className="h6 mb-0 fw-bold text-primary d-flex align-items-center gap-2">
                                    <i className="bi bi-pencil-square"></i>
                                    Editar video #{x.id}
                                  </h3>
                                  <span className="badge text-bg-light border text-body-secondary">
                                    Editando
                                  </span>
                                </div>

                                <div className="row g-3">
                                  <div className="col-12 col-md-8">
                                    <label htmlFor={`edit-video-title-${x.id}`} className="form-label fw-medium">
                                      Título <span className="text-danger">*</span>
                                    </label>
                                    <input
                                      id={`edit-video-title-${x.id}`}
                                      type="text"
                                      className="form-control"
                                      placeholder="Título"
                                      value={editV.title}
                                      disabled={busy}
                                      onChange={(e) =>
                                        setEditV({
                                          ...editV,
                                          title: e.target.value
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="col-12 col-md-4">
                                    <label htmlFor={`edit-video-price-${x.id}`} className="form-label fw-medium">
                                      Precio <span className="text-danger">*</span>
                                    </label>
                                    <div className="input-group">
                                      <span className="input-group-text bg-body">$</span>
                                      <input
                                        id={`edit-video-price-${x.id}`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="form-control"
                                        placeholder="Precio"
                                        value={editV.price}
                                        disabled={busy}
                                        onChange={(e) =>
                                          setEditV({
                                            ...editV,
                                            price: e.target.value
                                          })
                                        }
                                      />
                                    </div>
                                  </div>

                                  <div className="col-12">
                                    <label htmlFor={`edit-video-desc-${x.id}`} className="form-label fw-medium">
                                      Descripción
                                    </label>
                                    <textarea
                                      id={`edit-video-desc-${x.id}`}
                                      rows="2"
                                      className="form-control"
                                      placeholder="Descripción"
                                      value={editV.description}
                                      disabled={busy}
                                      onChange={(e) =>
                                        setEditV({
                                          ...editV,
                                          description: e.target.value
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="col-12">
                                    <label htmlFor={`edit-video-file-${x.id}`} className="form-label fw-medium">
                                      Reemplazar archivo <span className="text-body-secondary fw-normal">(opcional)</span>
                                    </label>
                                    <input
                                      key={editVideoInputKey}
                                      id={`edit-video-file-${x.id}`}
                                      type="file"
                                      accept="video/mp4,video/webm"
                                      className="form-control"
                                      disabled={busy}
                                      onChange={(e) =>
                                        setEditFile(e.target.files?.[0] || null)
                                      }
                                    />

                                    {editFile && (
                                      <div className="mt-2 p-2 px-3 rounded-3 bg-info-subtle text-info-emphasis small d-flex align-items-center justify-content-between gap-2">
                                        <div className="d-flex align-items-center gap-2 min-w-0">
                                          <i className="bi bi-file-earmark-arrow-up-fill flex-shrink-0"></i>
                                          <span className="text-truncate fw-medium">
                                            Nuevo archivo: {editFile.name}
                                          </span>
                                        </div>
                                        <span className="badge text-bg-light border text-body flex-shrink-0">
                                          {formatBytes(editFile.size)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">
                                  <button
                                    type="submit"
                                    className="btn btn-primary d-inline-flex align-items-center gap-2"
                                    disabled={busy}
                                  >
                                    {busy ? (
                                      <>
                                        <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                        Guardando...
                                      </>
                                    ) : (
                                      <>
                                        <i className="bi bi-check-lg"></i>
                                        Guardar cambios
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                                    disabled={busy}
                                    onClick={cancelEditVideo}
                                  >
                                    <i className="bi bi-x-lg"></i>
                                    Cancelar
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
                                <div className="min-w-0 flex-grow-1">
                                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                    <span className="badge text-bg-light border text-body-secondary">
                                      #{x.id}
                                    </span>
                                    <h3 className="h6 mb-0 fw-bold text-body text-break">
                                      {x.title}
                                    </h3>
                                  </div>

                                  {x.description ? (
                                    <p className="text-body-secondary small mb-2 text-break">
                                      {x.description}
                                    </p>
                                  ) : (
                                    <p className="text-body-secondary fst-italic small mb-2">
                                      Sin descripción
                                    </p>
                                  )}

                                  <span className="badge bg-success-subtle text-success border border-success-subtle fs-6 px-3 py-1">
                                    <i className="bi bi-tag-fill me-1"></i>
                                    {money(x.price_cents)}
                                  </span>
                                </div>

                                <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm px-3 py-2 d-inline-flex align-items-center gap-1"
                                    disabled={busy}
                                    onClick={() => startEditVideo(x)}
                                  >
                                    <i className="bi bi-pencil"></i>
                                    Editar
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm px-3 py-2 d-inline-flex align-items-center gap-1"
                                    disabled={busy}
                                    onClick={() => deleteVideo(x.id)}
                                  >
                                    <i className="bi bi-trash"></i>
                                    Eliminar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECCIÓN 2: PACKS */}
      <div className="row g-4">
        {/* CREAR PACK */}
        <div className="col-12 col-xl-4">
          <div className="card border-0 shadow-sm rounded-3 h-100">
            <div className="card-header bg-body border-bottom py-3 px-4 rounded-top-3">
              <h2 className="h5 mb-0 fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-folder-plus text-success"></i>
                Crear nuevo pack
              </h2>
            </div>

            <div className="card-body p-4">
              <form onSubmit={addPack} noValidate>
                <div className="mb-3">
                  <label htmlFor="pack-name" className="form-label fw-medium">
                    Nombre <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary">
                      <i className="bi bi-collection"></i>
                    </span>
                    <input
                      id="pack-name"
                      type="text"
                      className="form-control"
                      placeholder="Ej. Pack Inicial Completo"
                      value={pk.name}
                      disabled={busy}
                      onChange={(e) => setPk({ ...pk, name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="pack-description" className="form-label fw-medium">
                    Descripción
                  </label>
                  <textarea
                    id="pack-description"
                    rows="3"
                    className="form-control"
                    placeholder="Describí qué incluye este pack..."
                    value={pk.description}
                    disabled={busy}
                    onChange={(e) =>
                      setPk({
                        ...pk,
                        description: e.target.value
                      })
                    }
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="pack-price" className="form-label fw-medium">
                    Precio en pesos <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary fw-semibold">$</span>
                    <input
                      id="pack-price"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      placeholder="0.00"
                      value={pk.price}
                      disabled={busy}
                      onChange={(e) => setPk({ ...pk, price: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="form-label fw-medium mb-0">
                      Videos incluidos <span className="text-danger">*</span>
                    </span>
                    <span className="badge text-bg-secondary rounded-pill">
                      {pk.ids.length} seleccionados
                    </span>
                  </div>

                  {cat.videos.length === 0 ? (
                    <div className="p-3 rounded-3 bg-body-tertiary text-body-secondary small text-center border">
                      No hay videos disponibles para asignar.
                    </div>
                  ) : (
                    <div className="border rounded-3 p-2 bg-body-tertiary overflow-auto" style={{ maxHeight: '220px' }}>
                      {cat.videos.map((x) => {
                        const checked = pk.ids.includes(x.id);
                        return (
                          <div
                            key={x.id}
                            className={`form-check p-2 ps-5 rounded-2 mb-1 ${checked ? 'bg-success-subtle' : 'bg-body'
                              }`}
                          >
                            <input
                              id={`create-pack-video-${x.id}`}
                              type="checkbox"
                              className="form-check-input"
                              checked={checked}
                              disabled={busy}
                              onChange={(e) =>
                                setPk({
                                  ...pk,
                                  ids: e.target.checked
                                    ? [...pk.ids, x.id]
                                    : pk.ids.filter((i) => i !== x.id)
                                })
                              }
                            />
                            <label
                              htmlFor={`create-pack-video-${x.id}`}
                              className="form-check-label w-100 d-flex justify-content-between align-items-center gap-2"
                            >
                              <span className="text-truncate">{x.title}</span>
                              <span className="badge text-bg-light border text-body-secondary flex-shrink-0">
                                {money(x.price_cents)}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-success w-100 py-2 fw-semibold d-inline-flex align-items-center justify-content-center gap-2"
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                      Creando pack...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-plus-circle"></i>
                      Crear pack
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* LISTADO Y EDICIÓN DE PACKS */}
        <div className="col-12 col-xl-8">
          <div className="card border-0 shadow-sm rounded-3 h-100">
            <div className="card-header bg-body border-bottom py-3 px-4 rounded-top-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <h2 className="h5 mb-0 fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-collection-play text-success"></i>
                Administrar packs
                <span className="badge text-bg-success rounded-pill">{cat.packs.length}</span>
              </h2>
            </div>

            <div className="card-body p-4">
              {cat.packs.length === 0 ? (
                <div className="text-center py-5 px-3 bg-body-tertiary rounded-3 border border-dashed">
                  <i className="bi bi-collection fs-1 text-body-secondary d-block mb-2"></i>
                  <h3 className="h6 fw-semibold mb-1">No hay packs creados</h3>
                  <p className="text-body-secondary small mb-0">
                    Creá un pack seleccionando uno o más videos existentes.
                  </p>
                </div>
              ) : (
                <div className="row g-3">
                  {cat.packs.map((x) => {
                    const isEditing = editingPack === x.id;
                    const packVideoIds = Array.isArray(x.video_ids)
                      ? x.video_ids
                      : Array.isArray(x.videos)
                        ? x.videos.map((vItem) => (typeof vItem === 'object' ? vItem.id : vItem))
                        : [];

                    return (
                      <div className="col-12" key={x.id}>
                        <div
                          className={`card rounded-3 shadow-sm ${isEditing ? 'border-success bg-body-tertiary' : 'border bg-body'
                            }`}
                        >
                          <div className="card-body p-3 p-md-4">
                            {isEditing ? (
                              <form onSubmit={savePack} noValidate>
                                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                                  <h3 className="h6 mb-0 fw-bold text-success d-flex align-items-center gap-2">
                                    <i className="bi bi-pencil-square"></i>
                                    Editar pack #{x.id}
                                  </h3>
                                  <span className="badge text-bg-light border text-body-secondary">
                                    Editando
                                  </span>
                                </div>

                                <div className="row g-3">
                                  <div className="col-12 col-md-8">
                                    <label htmlFor={`edit-pack-name-${x.id}`} className="form-label fw-medium">
                                      Nombre <span className="text-danger">*</span>
                                    </label>
                                    <input
                                      id={`edit-pack-name-${x.id}`}
                                      type="text"
                                      className="form-control"
                                      placeholder="Nombre"
                                      value={editPk.name}
                                      disabled={busy}
                                      onChange={(e) =>
                                        setEditPk({
                                          ...editPk,
                                          name: e.target.value
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="col-12 col-md-4">
                                    <label htmlFor={`edit-pack-price-${x.id}`} className="form-label fw-medium">
                                      Precio <span className="text-danger">*</span>
                                    </label>
                                    <div className="input-group">
                                      <span className="input-group-text bg-body">$</span>
                                      <input
                                        id={`edit-pack-price-${x.id}`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="form-control"
                                        placeholder="Precio"
                                        value={editPk.price}
                                        disabled={busy}
                                        onChange={(e) =>
                                          setEditPk({
                                            ...editPk,
                                            price: e.target.value
                                          })
                                        }
                                      />
                                    </div>
                                  </div>

                                  <div className="col-12">
                                    <label htmlFor={`edit-pack-desc-${x.id}`} className="form-label fw-medium">
                                      Descripción
                                    </label>
                                    <textarea
                                      id={`edit-pack-desc-${x.id}`}
                                      rows="2"
                                      className="form-control"
                                      placeholder="Descripción"
                                      value={editPk.description}
                                      disabled={busy}
                                      onChange={(e) =>
                                        setEditPk({
                                          ...editPk,
                                          description: e.target.value
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="col-12">
                                    <div className="d-flex align-items-center justify-content-between mb-2">
                                      <span className="form-label fw-medium mb-0">
                                        Videos del pack <span className="text-danger">*</span>
                                      </span>
                                      <span className="badge text-bg-success rounded-pill">
                                        {editPk.ids.length} seleccionados
                                      </span>
                                    </div>

                                    {cat.videos.length === 0 ? (
                                      <div className="p-3 rounded-3 bg-body text-body-secondary small text-center border">
                                        No hay videos disponibles.
                                      </div>
                                    ) : (
                                      <div className="border rounded-3 p-2 bg-body overflow-auto" style={{ maxHeight: '220px' }}>
                                        {cat.videos.map((video) => {
                                          const checked = editPk.ids.includes(video.id);
                                          return (
                                            <div
                                              key={video.id}
                                              className={`form-check p-2 ps-5 rounded-2 mb-1 ${checked ? 'bg-success-subtle' : 'bg-body-tertiary'
                                                }`}
                                            >
                                              <input
                                                id={`edit-pack-${x.id}-video-${video.id}`}
                                                type="checkbox"
                                                className="form-check-input"
                                                checked={checked}
                                                disabled={busy}
                                                onChange={(e) =>
                                                  setEditPk({
                                                    ...editPk,
                                                    ids: e.target.checked
                                                      ? [...editPk.ids, video.id]
                                                      : editPk.ids.filter((id) => id !== video.id)
                                                  })
                                                }
                                              />
                                              <label
                                                htmlFor={`edit-pack-${x.id}-video-${video.id}`}
                                                className="form-check-label w-100 d-flex justify-content-between align-items-center gap-2"
                                              >
                                                <span className="text-truncate">{video.title}</span>
                                                <span className="badge text-bg-light border text-body-secondary flex-shrink-0">
                                                  {money(video.price_cents)}
                                                </span>
                                              </label>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">
                                  <button
                                    type="submit"
                                    className="btn btn-success d-inline-flex align-items-center gap-2"
                                    disabled={busy}
                                  >
                                    {busy ? (
                                      <>
                                        <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                        Guardando...
                                      </>
                                    ) : (
                                      <>
                                        <i className="bi bi-check-lg"></i>
                                        Guardar pack
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                                    disabled={busy}
                                    onClick={cancelEditPack}
                                  >
                                    <i className="bi bi-x-lg"></i>
                                    Cancelar
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
                                <div className="min-w-0 flex-grow-1">
                                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                    <span className="badge text-bg-light border text-body-secondary">
                                      #{x.id}
                                    </span>
                                    <h3 className="h6 mb-0 fw-bold text-body text-break">
                                      {x.name}
                                    </h3>
                                  </div>

                                  {x.description ? (
                                    <p className="text-body-secondary small mb-2 text-break">
                                      {x.description}
                                    </p>
                                  ) : (
                                    <p className="text-body-secondary fst-italic small mb-2">
                                      Sin descripción
                                    </p>
                                  )}

                                  <div className="d-flex flex-wrap align-items-center gap-2">
                                    <span className="badge bg-success-subtle text-success border border-success-subtle fs-6 px-3 py-1">
                                      <i className="bi bi-tag-fill me-1"></i>
                                      {money(x.price_cents)}
                                    </span>

                                    {packVideoIds.length > 0 && (
                                      <span className="badge text-bg-light border text-body-secondary px-2 py-1">
                                        <i className="bi bi-play-btn me-1"></i>
                                        {packVideoIds.length}{' '}
                                        {packVideoIds.length === 1 ? 'video' : 'videos'}
                                      </span>
                                    )}
                                  </div>

                                  {packVideoIds.length > 0 && (
                                    <div className="d-flex flex-wrap gap-1 mt-2">
                                      {packVideoIds.map((vidId) => (
                                        <span
                                          key={vidId}
                                          className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle"
                                        >
                                          <i className="bi bi-camera-video me-1"></i>
                                          {videoTitleById.get(vidId) || `Video #${vidId}`}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm px-3 py-2 d-inline-flex align-items-center gap-1"
                                    disabled={busy}
                                    onClick={() => startEditPack(x.id)}
                                  >
                                    <i className="bi bi-pencil"></i>
                                    Editar
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm px-3 py-2 d-inline-flex align-items-center gap-1"
                                    disabled={busy}
                                    onClick={() => deletePack(x.id)}
                                  >
                                    <i className="bi bi-trash"></i>
                                    Eliminar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}