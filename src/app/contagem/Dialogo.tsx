'use client'

import { useEffect, type ReactNode } from 'react'

interface Props {
  titulo: string
  onFechar: () => void
  children: ReactNode
}

// Janela simples dentro da página (no lugar de prompt/confirm/alert do navegador)
export default function Dialogo({ titulo, onFechar, children }: Props) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onFechar}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <div
        className="w-full max-w-sm rounded-lg bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-bold text-slate-900">{titulo}</h2>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  )
}