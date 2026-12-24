import plates from '../server/plates.json' with { type: 'json' }
import { share } from '../server/share.js'

export default { fetch: (request) => share(request, plates) }
