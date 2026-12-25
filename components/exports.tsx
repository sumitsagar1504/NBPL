"use client";
import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { Download, Share2 } from "lucide-react";
import { formatDate } from "@/lib/tournament";
export function ExportPanel({
  title,
  logo,
  updated,
  csv,
  children,
  formats = ["PNG", "PDF", "CSV"],
}: {
  title: string;
  logo: string;
  updated: string;
  csv?: string[][];
  children: ReactNode;
  formats?: string[];
}) {
  const id = useId(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  function save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function exportFile(format: string) {
    setBusy(true);
    setMessage("");
    const name = "NBPL-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    try {
      if (format === "CSV" && csv) {
        const text = csv
          .map((row) =>
            row
              .map(
                (cell) =>
                  '"' +
                  (/^[=+@\t\r-]/.test(cell) &&
                  !/^[-+]?[0-9]+(\.[0-9]+)?$/.test(cell)
                    ? "'" + cell
                    : cell
                  ).replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n");
        save(
          new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }),
          name + ".csv",
        );
      } else {
        const target = document.getElementById(id);
        if (!target) throw Error();
        const { toCanvas } = await import("html-to-image");
        const widestTable = Math.max(
          0,
          ...Array.from(target.querySelectorAll(".table-wrap")).map(
            (table) => table.scrollWidth,
          ),
        );
        const width = Math.max(target.clientWidth, widestTable + 36, 520);
        const clone = target.cloneNode(true) as HTMLElement;
        Object.assign(clone.style, {
          position: "fixed",
          left: "-12000px",
          top: "0",
          width: width + "px",
        });
        clone.removeAttribute("id");
        clone.inert = true;
        document.body.append(clone);
        let canvas: HTMLCanvasElement;
        try {
          canvas = await toCanvas(clone, {
            backgroundColor: "#fff",
            pixelRatio: 2,
            style: { position: "static", left: "auto", top: "auto" },
          });
        } finally {
          clone.remove();
        }
        if (format === "PNG") {
          const image = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve),
          );
          if (!image) throw Error();
          save(image, name + ".png");
        } else {
          const { jsPDF } = await import("jspdf");
          const printableWidth = 190;
          const pagePixels = Math.floor((277 * canvas.width) / printableWidth);
          const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
          for (let y = 0; y < canvas.height; y += pagePixels) {
            if (y > 0) pdf.addPage();
            const page = document.createElement("canvas");
            page.width = canvas.width;
            page.height = Math.min(pagePixels, canvas.height - y);
            page
              .getContext("2d")!
              .drawImage(
                canvas,
                0,
                y,
                canvas.width,
                page.height,
                0,
                0,
                page.width,
                page.height,
              );
            pdf.addImage(
              page,
              "PNG",
              10,
              10,
              printableWidth,
              (page.height * printableWidth) / page.width,
            );
          }
          pdf.save(name + ".pdf");
        }
      }
      setMessage(format + " export ready.");
    } catch {
      setMessage("Export failed. Check image availability and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    const url = location.href;
    try {
      if (navigator.share)
        await navigator.share({ title: "NBPL · " + title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Copy the link from your browser’s address bar.");
    }
  }
  return (
    <>
      <div className="toolbar" aria-label="Export and sharing">
        {formats
          .filter((format) => format !== "CSV" || csv)
          .map((format) => (
            <button
              key={format}
              className="button secondary"
              disabled={busy}
              onClick={() => void exportFile(format)}
            >
              <Download size={14} />
              {format}
            </button>
          ))}
        <button className="button secondary" onClick={() => void share()}>
          <Share2 size={14} /> Share link
        </button>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <div className="export-sheet" id={id}>
        <div className="export-brand">
          <Image
            unoptimized
            src={!logo || logo === "/nbpl.svg" ? "/nbpl-logo.png" : logo}
            width="37"
            height="37"
            alt=""
          />
          <div>
            Nalanda Badminton Premier League · {title}
            <small>
              {updated
                ? "Updated " + formatDate(updated) + " IST"
                : "Fresh season"}{" "}
            </small>
          </div>
        </div>
        {children}
      </div>
    </>
  );
}
