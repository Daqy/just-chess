import BaseSquare from "./base-square";

export default function InCheckSquare({ position }: { position: string }) {
  return <BaseSquare custom_class={`check bg-theme`} position={position} />;
}
