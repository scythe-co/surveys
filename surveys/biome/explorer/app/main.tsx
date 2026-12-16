import { render } from "preact";
import { App } from "./app";
import { AnswersPage } from "./pages/answers";
import { ChangesPage } from "./pages/changes";
import { FavouritesPage } from "./pages/favourites";
import { MiscPage } from "./pages/misc";
import { NewBiomePage } from "./pages/new-biome";

render(
  <App
    routes={[
      { name: "favourites", label: "Favourites", Page: FavouritesPage },
      { name: "changes", label: "Changes", Page: ChangesPage },
      { name: "new-biome", label: "New biome", Page: NewBiomePage },
      { name: "answers", label: "Answers", Page: AnswersPage },
      { name: "misc", label: "Misc", Page: MiscPage },
    ]}
  />,
  document.body,
);
