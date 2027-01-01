const memo = component => () => component()

export const Foo = () => {}
export default memo(Foo)
