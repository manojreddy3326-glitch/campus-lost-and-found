import { useRef, useState } from "react";
import Icon from "./Icon";

const CATEGORIES = [
  "Electronics",
  "Personal Items",
  "Books & Stationery",
  "ID Cards",
  "Keys",
  "Clothing",
  "Sports",
  "Other",
];

const pad = (value) => String(value).padStart(2, "0");

const todayDMY = () => {
  const now = new Date();
  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
};

/** Keeps the field as DD/MM/YYYY while the student types. */
const formatDateText = (value) => {
  const digits = String(value).replace(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean);
  return parts.join("/");
};

/** Returns { iso, date } for a valid DD/MM/YYYY string, otherwise null. */
const parseDateText = (text) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(text).trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getDate() !== day ||
    date.getMonth() !== month - 1 ||
    date.getFullYear() !== year
  ) {
    return null;
  }

  return { date, iso: `${year}-${pad(month)}-${pad(day)}` };
};

const EMPTY = {
  name: "",
  category: "Electronics",
  location: "",
  description: "",
  contact: "",
  date: todayDMY(),
  image: "",
};

/**
 * Reads the chosen file and returns a compressed JPEG data URL (max 800 px),
 * so a phone photo becomes a ~60-120 KB string that can be stored on the item
 * document without an external file service.
 */
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const img = new Image();

      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };

      img.onerror = () => reject(new Error("That file could not be read as an image."));
      img.src = reader.result;
    };

    reader.onerror = () => reject(new Error("That file could not be read."));
    reader.readAsDataURL(file);
  });

/**
 * Report form: item name, category, location, description, the date the item
 * was lost / found, an optional photo and an optional contact.
 */
export default function ReportForm({ type, user, onSubmit, busy, duplicates, onDismissDuplicates }) {
  const [form, setForm] = useState(EMPTY);
  const [localError, setLocalError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);

  const isLost = type === "Lost";
  const dateLabel = isLost ? "Date lost" : "Date found";

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setLocalError("Please choose an image file (JPG, PNG or WebP).");
      return;
    }

    setPhotoBusy(true);
    setLocalError("");

    try {
      const dataUrl = await compressImage(file);
      setForm((current) => ({ ...current, image: dataUrl }));
    } catch (error) {
      setLocalError(error.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = () => {
    setForm((current) => ({ ...current, image: "" }));
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");

    if (!form.name.trim()) return setLocalError("Please enter the item name.");
    if (form.description.trim().length < 10)
      return setLocalError("Description must be at least 10 characters.");
    if (!form.location.trim())
      return setLocalError(
        isLost ? "Please enter where you lost it." : "Please enter where you found it."
      );
    const parsedDate = parseDateText(form.date);
    if (!parsedDate) {
      return setLocalError(`Please type the ${dateLabel.toLowerCase()} as DD/MM/YYYY, e.g. 24/11/2026.`);
    }

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (parsedDate.date > endOfToday) {
      return setLocalError("The date cannot be in the future.");
    }

    const ok = await onSubmit({
      name: form.name.trim(),
      title: form.name.trim(),
      category: form.category,
      location: form.location.trim(),
      description: form.description.trim(),
      contact: form.contact.trim(),
      date: parsedDate.iso,
      image: form.image,
      type: type.toLowerCase(),
      status: type,
    });

    if (ok) {
      setForm({ ...EMPTY, date: todayDMY() });
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <form className="report-form glass" onSubmit={handleSubmit}>
      <header className="report-form__head">
        <span className={`item-card__icon ${isLost ? "is-lost" : "is-found"}`}>
          <Icon name={isLost ? "search" : "bag"} size={18} />
        </span>
        <div>
          <h2>Report a {type.toLowerCase()} item</h2>
          <p>Type the {dateLabel.toLowerCase()} (DD/MM/YYYY) and add an optional photo.</p>
        </div>
      </header>

      {!user ? (
        <p className="notice notice--warn">
          <Icon name="shield" size={16} />
          Please log in to post a listing.
        </p>
      ) : null}

      <div className="field">
        <label htmlFor={`${type}-name`}>Item name</label>
        <input
          id={`${type}-name`}
          name="name"
          value={form.name}
          onChange={update}
          placeholder="e.g. Black laptop charger"
          maxLength={120}
          required
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor={`${type}-category`}>Category</label>
          <select id={`${type}-category`} name="category" value={form.category} onChange={update} required>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor={`${type}-date`}>{dateLabel}</label>
          <input
            id={`${type}-date`}
            name="date"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            required
            value={form.date}
            onChange={(event) =>
              setForm((current) => ({ ...current, date: formatDateText(event.target.value) }))
            }
            placeholder="DD/MM/YYYY"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${type}-location`}>
          {isLost ? "Where did you lose it?" : "Where did you find it?"}
        </label>
        <input
          id={`${type}-location`}
          name="location"
          value={form.location}
          onChange={update}
          placeholder="e.g. Library - 2nd floor"
          maxLength={120}
          required
        />
      </div>

      <div className="field">
        <label htmlFor={`${type}-description`}>Description</label>
        <textarea
          id={`${type}-description`}
          name="description"
          value={form.description}
          onChange={update}
          rows={3}
          maxLength={1000}
          required
          placeholder="Colour, marks, contents — anything that helps identify it"
        />
      </div>

      <div className="field">
        <label htmlFor={`${type}-photo`}>Photo (optional)</label>

        {form.image ? (
          <div className="photo-preview">
            <img src={form.image} alt="Preview of the item you are reporting" />
            <div className="photo-preview__side">
              <span>Photo attached</span>
              <button type="button" className="ghost-btn ghost-btn--tiny ghost-btn--danger" onClick={removePhoto}>
                <Icon name="close" size={13} />
                Remove
              </button>
            </div>
          </div>
        ) : (
          <label className="photo-drop" htmlFor={`${type}-photo`}>
            <Icon name="plus" size={16} />
            <span>{photoBusy ? "Preparing photo..." : "Add a photo of the item"}</span>
            <small>JPG, PNG or WebP · resized automatically</small>
          </label>
        )}

        <input
          ref={fileRef}
          id={`${type}-photo`}
          name="photo"
          type="file"
          accept="image/*"
          onChange={handlePhoto}
          className="photo-input"
        />
      </div>

      <div className="field">
        <label htmlFor={`${type}-contact`}>Contact (optional)</label>
        <input
          id={`${type}-contact`}
          name="contact"
          value={form.contact}
          onChange={update}
          placeholder={user?.email || "Phone or email"}
        />
      </div>

      {localError ? <p className="notice notice--error">{localError}</p> : null}

      {duplicates?.length ? (
        <div className="notice notice--dupe">
          <div className="notice__row">
            <Icon name="spark" size={16} />
            <strong>Posted — but {duplicates.length} similar listing(s) already exist</strong>
            <button type="button" className="icon-btn icon-btn--tiny" onClick={onDismissDuplicates}>
              <Icon name="close" size={14} />
            </button>
          </div>
          <ul>
            {duplicates.map((dupe) => (
              <li key={dupe.id}>
                {dupe.title} · {dupe.location} · {Math.round(dupe.score * 100)}% match
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button type="submit" className="primary-btn primary-btn--block" disabled={busy || !user}>
        {busy ? "Posting..." : `Post ${type.toLowerCase()} item`}
      </button>
    </form>
  );
}
