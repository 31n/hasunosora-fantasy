/** ページの左上に置く「← 〜に戻る」ボタン */
export default function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        marginBottom: '16px',
        padding: '8px 16px',
        backgroundColor: 'transparent',
        border: '2px solid #e5e7eb',
        borderRadius: '8px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}
    >
      ← {label}
    </button>
  );
}
