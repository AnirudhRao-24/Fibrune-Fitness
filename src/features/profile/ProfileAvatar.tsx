import { useState } from "react";

export function ProfileAvatar({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState("");
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <div className="profileAvatar" aria-hidden="true">
      {photo && photo !== failed
        ? <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(photo)} />
        : initials || "F"}
    </div>
  );
}
