"use client";
export default function ConfirmButton({ children, message = "តើអ្នកប្រាកដថាចង់លុបមែនទេ?", className = "" }: { children: React.ReactNode; message?: string; className?: string }) {
  return (
    <button type="submit" className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
