
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function Watch() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [downloading, setDownloading] = useState(false);
  const [msg, setMsg] = useState('');

  const videoId = Number(id);

  const downloadVideo = async () => {
    if (!Number.isSafeInteger(videoId) || videoId <= 0) {
      setMsg('ID de video inválido');
      return;
    }

    try {
      setDownloading(true);
      setMsg('');

      const response = await fetch(
        `/api/videos/${videoId}/download`,
        {
          method: 'GET',
          credentials: 'include'
        }
      );

      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? 'No tenés permiso para descargar este video'
            : 'No se pudo descargar el video'
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `video-${videoId}`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      URL.revokeObjectURL(url);

    } catch (e) {
      setMsg(e.message);
    } finally {
      setDownloading(false);
    }
  };

  if (!Number.isSafeInteger(videoId) || videoId <= 0) {
    return <p>Video inválido.</p>;
  }

  return (
    <div className="watch-page">

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 20
      }}>

        <button
          className="sec"
          onClick={() => navigate('/')}
        >
          ← Volver al catálogo
        </button>

        <button
          onClick={downloadVideo}
          disabled={downloading}
        >
          {downloading ? 'Descargando...' : '⬇ Descargar video'}
        </button>

      </div>

      {msg && (
        <div className="card" style={{ marginBottom: 16 }}>
          {msg}
        </div>
      )}

      <div className="card">
        <video
          controls
          controlsList="nodownload"
          playsInline
          preload="metadata"
          style={{
            width: '100%',
            maxHeight: '75vh',
            background: '#000',
            display: 'block',
            borderRadius: 8
          }}
          src={`/api/videos/${videoId}/stream`}
          onContextMenu={e => e.preventDefault()}
        />
      </div>

    </div>
  );
}
