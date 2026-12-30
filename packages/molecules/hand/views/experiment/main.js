// core
import { translator } from '@papit/translator';
import "@papit/codeblock";

// component
import '@ahoy/hand';

window.onload = () => {
    console.log('[demo]: window loaded');

    translator.add({ id: "en", url: "/en.json" });
    translator.change("en");
}

