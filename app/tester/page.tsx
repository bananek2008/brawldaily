import {redirect} from 'next/navigation'
import {getUser,isTesterUser} from '@/lib/server/session'
import {TesterPanel} from '@/components/tester-panel'
import {PageHeader} from '@/components/ui-bits'
export const metadata={title:'Panel Testera',robots:{index:false}}
export default async function Page(){const user=await getUser();if(!user)redirect('/sign-in');const role=await isTesterUser(user.id);if(!role.tester)redirect('/');return <><PageHeader title="Panel Testera" lead="Prywatne narzędzia testowe — zmiany dotyczą wyłącznie Twojego konta testowego."/><TesterPanel/></>}
