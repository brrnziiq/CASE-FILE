
"use client";

import { useState } from "react";

export default function TestPage() {
  const [result, setResult] = useState("Жду касания...");

  return (
    <main
      className="min-h-screen bg-black p-8 text-white"
      style={{ touchAction: "auto", pointerEvents: "auto" }}
    >
      <h1 className="mb-8 text-2xl">Проверка касаний</h1>

      <div
        onTouchStart={() => setResult("TOUCH START — касание получено!")}
        onPointerDown={() => setResult("POINTER DOWN — указатель получен!")}
        onClick={() => setResult("CLICK — нажатие получено!")}
        style={{
          touchAction: "manipulation",
          pointerEvents: "auto",
          WebkitUserSelect: "none",
          userSelect: "none",
        }}
        className="bg-[#A43B40] p-12 text-center text-xl"
      >
        КОСНИСЬ МЕНЯ
      </div>

      <p className="mt-8">{result}</p>
    </main>
  );
}
