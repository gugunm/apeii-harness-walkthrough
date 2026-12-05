# Project Prompts

1. create me basic pnpm project, use pnpm workspace for creating the monorepo. no apps/packages for now
2. setup boilerplate for:
   - apps/api - using hono, zod, zValidator
   - apps/platform - using react, vite, tanstack router(filebase), tailwindcss

   do as simple as possible

   note: write my prompts in single file named "PROJECT_PROMPTS.md" and save in root folder.

3. next, setup pnpm packages as following:

   - packages/agents
   - packages/ui
   - packages/observability
   - packages/db

   all is boilerplate, setup as simple as possible.

4. next, setup oxlint and oxfmt in the root.
   add those json config in the root.

   add couple of scripts:

   - pnpm lint
   - pnpm format

   do as standard as possible

5. next, please create me docs/

   - docs/decision/xxxx-meaningfulname.md
   - docs/product/xxxx-meaningfulname.md
   - docs/rules/{frontend, backend, packages, architecture, ...}.md

   decision is for engineering decision.
   product is for product decision.
   rules is the constraint and guide how to work with this codebase.

   here is what i want:

   API:
   use module-driven.
   ie, src/module/:module-name/

   - router.ts
   - schema.ts
   - service.ts

   Frontend:
   use module-driven.
   ie, src/module/:module-name/

   - components/ for reusable components only
   - hooks/ for reusable hooks only
   - types.ts
   - for Pages/route, should be written in the routes/

   keep everything pragmatic and dead simple.

6. next, create me AGENTS.md,
   this file should be more about constraint instead of information architecture. Tell how to work with docs.
7. Next, please setup me drizzle orm + postgres for @packages/db/ and create me docker-compose.yml for postgres instance. do not use standard port for it.

   setup as simple as possible. make sure its usable.

8. please setup shadcn, install all components and hooks in @../ui/ make sure its excluded from formater/linter.
9. please setup me better-auth and wiring up @apps/api/ and @apps/platform/ using our @packages/db/

   For now, we save name, email, and password for registering.
   For login, use email and password.

   Please create routes for /signin and /signup in frontend
   use @packages/ui/

   implement as simple as possible.
   out of scope.

   - email verification
   - forgot password

10. i need you to setup anvia/core anvia/openai into packages/agents/ we will need this:

    src/

    - tools/
    - evals/
    - utils/
    - core.ts
    - instruction.ts
    - index.ts

    We need runAgent(options) that can invoke from the app level.
    However we dont need to wiring up right now.

    keep as simple as possible.

11. append to @PROJECT_PROMPTS.md and also for the next prompts
12. feedback.

    - runAgent Options, need tools, memory (undefined right now)
    - maxTurns should be 75
    - prompt should not string only, it beetween string | Message
    - return should use .stream() instead.

13. Next, please create new tools/web-search/{index,service}.ts use tavily client, and add into my .env, i'll fill the value later.
14. yes, pls add it as well
15. create .env.example as well
16. next, please create src/runner.ts that using cli tool. I'd like to be able to run: pnpm runner:run that invoke the runAgent(). do as simple as possible.
17. update the @PROJECT_PROMPTS.md
18. i just added @anvia/memory drizzle inside packages/db.

    i need you to complete the setup inside packages/db.
    create memory.ts inside pakackages/agents that related to anvia/memory

19. feedback.

    in memory.ts, create function for createMemoryStore, createMemory, and createSession. you should read this docs for the implementation https://docs.anvia.dev/packages/memory-drizzle.html

20. update the @PROJECT_PROMPTS.md automatically
21. (pasted selection: packages/db/src/anvia-memory.ts re-export block from '@anvia/memory-drizzle')

    feedback. write down all the codebase

22. packages/db/src/index.ts

    simplified this file as abstraction

23. Next, setup anvia.dev/lens in the root. and then prepare anvia/lens in @packages/observability/ that we can register in runAgent() whenever we need.
24. (selection: packages/observability/src/index.ts) complete this options configuration
25. (selection: packages/observability/src/index.ts) create some function named createLens wrap the LensClient
26. Please create me harness.config.ts in the root.
    What i would like to do here is, to having config file for this harness.

    What i need:

    - prompt file path, it have to be markdown file that will replace instruction.ts
    - models, basically its a model available and client used, i need it to include available model, context metadata, reasoning effort level, and so on.
    - i also need to have plugins path, basically plugins is where i add any additional tools, i will have plugins/ in the root. Plugin would contain manifest and the tool i wanted to register. Meaning you need packages/plugins-client

    Lets implement as simple as possible, i can basically iterate later.

27. I would like you to audit all comments in the codebase.
    Would I'd like to do:

    - clean up the comments, especially the single lines.
    - comments should be about Why instead of What.

28. Next, let's extract all the reusable types into types.ts on each packages/modules.
29. Next, I would like you to create rule in oxfmt.

    if statement should have space/breakline on top-bottom of it.
    and then format it.

30. put the oxlint plugins into tooling/ in the root
31. Next, let's create rules for following

    - no nested ternary
    - no condiitonal spread operator

    please commit first before change everything.

- tidy up the PRD file in @docs/plan/PRD.md

- now, detail the tech stack section. if the stack existed in this project, write it in tech stack items. i will develop the mobile app in /apps/mobile

- add capacitor as mobile app framework

- use ionic react, update the PRD and add a decision doc. the @apeii/ui use for web app later, dont remove it.

- complete the @AGENTS.md as follow: what Rukun is in 3 lines, the tech stack, how to run/test/lint, folder structure and coding conventions, links to other docs, explicit donts such as "dont add AI features" and "dont add packages without asking".

- now, help me write the user stories in @docs/plan/user-stories.md refer to the @docs/plan/prd.md (what to build and when its done; one story per behavior with testable acceptance criteria, e.g. recurring bill with due day 31 and 08:00 WIB reminders)

- review the @docs/plan/user-stories.md

- go ahead (apply the user-stories review fixes)

- children can upload for context needed, example for reciept (permissions table in user-stories.md)

- upload mean is uploading docs/image in chat so dont need approval, isnt it?

- write the detail for data model in @docs/plan/data-model.md tables & rules (users, families, family_members, bills, bill_payments, expenses, categories, events; field types, relations, family_id on every record; visibility shared/private; postgres main db, qdrant RAG vector db). as simple as possible, tell me what to append.

- add the proposed tables and update the PRD scope

- add the stories and expand the agent tools

- raise tool routing eval cases to 13. if its primary, do it. but, dont make project too complex.

- next, create me screens and flows in docs/plan/screens.md (screen list and navigation; per screen what it shows, what the user can do, empty/loading/error states; rough sketches)

- write the ordered milestones @docs/plan/build-plan.md (small sequential tickets, each ending in something runnable: setup/auth/family, bills create/list/pay, bill reminders, expense log, calendar). as simple as possible, append other items not written yet.

- add a concern to the agent to do one milestone at a time.

- i renamed the prd to PRD.md

- i created folder infra/ in the root. insert the lens/ into it, add other infra required by this project, such as qdrant, postgres.

- track the lens compose

- commit all changes

- push it

- can we start development?

- /design:design-system

- /design:design-system create file reference that can i used for app mobile designing in pen.dev. ask confirmation dont use your assumption for any ui taste decision

- create the file inside /docs/plan/ folder

- is it enough to send @docs/plan/screens.md adn @docs/plan/design-system.md to pen.dev?

- yes, fix the conflict first
- sorry, use floating button FAB

- yes, add the missing components

- UI text in English, logo later

- Run an accessibility review against WCAG AA, what is WCAG AA

- can you access Rukun.pen currently open?

- pls help me to do following: export the logo (SVG + app-icon PNGs); generate a developer handoff spec (layout, tokens, component props, states, edge cases); run an accessibility review against WCAG AA; put all results into @docs/ui-design/ folder

- identify and generate the components on the Rukun.pen into packages/mobile-ui/ folder as importable components while crafting the app pages. (answered: components only; deps react, react-dom, @ionic/react, ionicons + tailwind approved; keep package + decision 0006)

now we jump into @apps/mobile/ do a scaffolding project for mobile app based on @docs/plan/build-plan.md milestone 1 point 1.6. create it using simple modular architecture. do it as simple as possible.

now, build screens A1, A2, A3 base on Rukun.pen design plan. use the mobile components in @packages/mobile-ui to build each

you only need to build the ui for now without real api implementation

remove the underline while user focus on the email field on /signin

good job, now build the screens T1-T4.

now build the rest of the screens related to milestones

look at this page http://localhost:5173/agenda/bill/2 revise it follow the design pls. all header with back button and title have to follow the header in layer "D1 Item detail". make a component for it and reuse for all needed pages

where is the page to see the chat histories?

follow the design pls for this page http://localhost:5173/family

follow this layer M2 Add member

(design feedback pasted from the browser for /agenda, /family, /documents, /chat, M3 MCP token: match the pen design, fix spacing, redesign the Family header)

commit separately and push

setup server.allowedHosts in apps/mobile/vite.config.js for this domain mac-gugun.tail68d62a.ts.net

iam changing mind to edit the mobile app name from Rukun to Kinora with tagline "Life is better together"

(design feedback pasted from the browser: chat composer, bubble spacing, proposal card, password reveal button, sign-in logo size 80x80 and wordmark spacing)

set to 4px (gap between chat bubbles)

commit separately and push

you should add the max width, when i open with browser, the ui is not broken

the bottom sheet brawer is broken

commit and push

organize the mobile routes files please

good. commit and push

merge this branch into main, dont need PR right now

try adjust the gap bubble chat to 2px

ok commit and push

organize the mobile routes files please

how to know the milestone items are done?

yes, add a status column

what have not done in item 1.6?

i have installed bluestack air and run it. run this app on emulator

try again, i have turn on ADB in bluestack

commit and push

analyze the anvia lens. now, the use message input, output, not showing. i need you to enable it in the anvia config, then the input and output written in anvia lens -> trace

the chat ui still render a raw markdown text. pls fix it and set the line height more nicer pls

set the chat menu as the default home screen

now, change the default capacitor icon in the home screen handphone with the kinora logo

apakah kinora bisa menjadi asisten saya di handphone? misal "call kontak abigen dengan whatsapp" menggunakan voice ?

is working tree clean?

commit and push it

i plan to store to the qdrant cloud for free tier. what should i choose for those config on the image [Image #1]

ok i dont create manually.

can you help me to setup the storage to r2 cloudflare?

add optional db, i want to use supabase

done

yes fix qdrant first

secret key, access key, token value? where i put? the env doesnt have token vale

done, check again

why my env r2 are failing?

test again

done

test again

commit and push

can i deploy the api to vercel?

how if on my own vps using coolify?

finish M12 first, make no mistakes!

create github workflow, inside of it, build the image of apps/api in the github action and publish it to the github packages. the workflow runs while i push to the main branch

commit first

sure, i stopped other session

create second docker-compose.api.yml only for running apps/api in coolify.

skip the last 2 M12.3 and M12.4

commit and push

merge all commit from this branch to main

yes push main

yes add it and push main

so i copy paste the json file to persistent storage file?

how to disbaled auto deploy in coolify when i push to main, and using API to activate the auto pul latest image from ghcr

add the step 3 first

example of coolify webhook url

https://cool.gugunmediamer.com/project/<project>/environment/<env>/application/<app>/advanced create from this

what is the permission type? (API token)

the endpoint has changed to post

commit and push main

why error? (secrets are environment secrets in coolify-deploy)

commit and push main

build the apk using api url api-kinora.gugunmediamer.com

build app produciton

couldnt reach the server. check your connection

why the logo back to default capacitor?

create the app-release version pls

notif doesnt work

yes add local notifications for foreground

commit and push main

how to push the apk and ios installer to release github repo page

so we can only publish the android .apk?

write the github actions workflow for apk release and ios release

what next?

what are th secrets?

can you set it with gh?

api url is api-kinora.gugunmediamer.com

commit and push it

merge to main and do both steps
