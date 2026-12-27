import React from "react";
import Image from "next/image";

/* the first cards of a deck, held like a hand */
const DeckFan = ({ images }: { images: readonly string[] }) => (
  <span className="deck-fan" aria-hidden="true">
    {images.slice(0, 3).map((src) => (
      <Image
        className="fan-card"
        key={src}
        src={src}
        width={72}
        height={72}
        alt=""
      />
    ))}
  </span>
);

export default DeckFan;
