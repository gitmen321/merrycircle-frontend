import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

export function useDirectoryFilters(directory: string) {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const city = params.get("city") || "";
  const [draftSearch, setSearch] = useState(search);
  const [draftCity, setCity] = useState(city);

  // Direct links and browser Back/Forward restore the visible filters.
  useEffect(() => {
    setSearch(search);
    setCity(city);
  }, [directory, search, city]);
  useEffect(() => {
    if (draftSearch === search && draftCity === city) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      for (const [key, value] of [
        ["search", draftSearch],
        ["city", draftCity],
      ]) {
        value ? next.set(key, value) : next.delete(key);
      }
      next.delete("page");
      next.delete("cursor");
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [draftSearch, draftCity, search, city, params, setParams, directory]);

  function param(key: string, value: string) {
    const next = new URLSearchParams(params);
    // Keep any text still waiting for its debounce when choosing another filter.
    for (const [name, text] of [
      ["search", draftSearch],
      ["city", draftCity],
    ]) {
      text ? next.set(name, text) : next.delete(name);
    }
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    if (key !== "cursor") next.delete("cursor");
    setParams(next);
  }
  return { params, param, draftSearch, setSearch, draftCity, setCity };
}
